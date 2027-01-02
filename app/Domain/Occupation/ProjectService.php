<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

use App\Models\User;
use DomainException;
use Illuminate\Database\Connection;

final class ProjectService
{
    public function __construct(private Connection $db) {}

    public function execute(User $actor, array $input): array
    {
        $op = is_string($input['op'] ?? null) ? trim($input['op']) : '';
        $readOnly = in_array($op, ['list', 'myTasks', 'systemAudit', 'systemAuditDetail', 'home', 'open', 'previewPlanCopy', 'survey', 'photo', 'history', 'audit', 'detail', 'projectQuality'], true)
            || ($op === 'sharedCatalog' && field($input, 'sub', 20, false) === '');
        if ($readOnly) {
            return $this->handle(new OccRepository($this->db, $actor->getKey()), $actor->profile(), $input);
        }

        return $this->db->transaction(fn () => $this->handle(
            new OccRepository($this->db, $actor->getKey()), $actor->profile(), $input
        ), 3);
    }

    private function occAccess(bool $allowed): void
    {
        insist($allowed, 'Bạn không có quyền thực hiện thao tác này trong dự án.', 403);
    }

    private function sameRevision(array $b, array $record): void
    {
        insist(($b['revision'] ?? null) === $record['revision'], 'Dữ liệu đã thay đổi. Xem bản mới trước khi lưu lại.', 409);
    }

    private function handle(OccRepository $db, array $user, array $b): array
    {
        $uid = $db->uid;
        $expert = new ExpertReview($db, $this->db);
        $admin = $user['role'] === 'admin';
        $op = field($b, 'op', 25);
        if (in_array($op, ['projectMeta', 'editProject', 'create', 'clone'], true) && array_key_exists('meta', $b)) {
            insist(is_array($b['meta']), 'Thông tin lịch khảo sát không hợp lệ.');
        }
        if ($op === 'list') {
            $assignments = $admin ? $db->rows('SELECT m.project,m.user_id,m.role,u.username,u.full_name,p.company,p.name project_name FROM occ_members m JOIN plld_users u ON u.id=m.user_id JOIN occ_projects p ON p.id=m.project ORDER BY p.id DESC,u.username') : [];

            return ['projects' => $db->enrichedProjects($admin, $uid), 'assignments' => $assignments];
        }
        if ($op === 'myTasks') {
            return $this->myTasks($db, $admin, $uid, $b);
        }
        if ($op === 'systemAudit') {
            $this->occAccess($admin);

            return $this->systemAudit($db, $b);
        }
        if ($op === 'systemAuditDetail') {
            $this->occAccess($admin);
            $log = $db->one('SELECT a.id,a.project,a.job,a.worker,a.op,a.created,a.payload,p.company,p.name project_name,u.username,u.full_name FROM occ_audit a JOIN occ_projects p ON p.id=a.project JOIN plld_users u ON u.id=a.actor WHERE a.id=?', [whole($b['id'] ?? null)]);
            $log['data'] = unpackOcc($log['payload']);
            unset($log['payload']);

            return ['audit' => $log];
        }
        if ($op === 'sharedCatalog') {
            $sub = field($b, 'sub', 20, false);
            $revisionKey = 'occ_catalog:revisions';
            if ($sub === '') {
                // Read versions first. A concurrent update can only make this editor stale.
                $versions = $db->setting($revisionKey) ?? [];

                return ['rulesRevision' => $versions['rulesRevision'] ?? 0, 'devicesRevision' => $versions['devicesRevision'] ?? 0,
                    'rules' => $db->sharedRules(), 'devices' => $db->sharedDevices(), 'standards' => EnvironmentStandards::catalog($db)];
            }
            $this->occAccess($admin);
            if ($sub === 'standards') {
                $this->db->table('plld_settings')->insertOrIgnore(['id' => EnvironmentStandards::KEY, 'payload' => '[]', 'updated_at' => gmdate('c'), 'server_updated_ms' => 0]);
                $this->db->table('plld_settings')->where('id', EnvironmentStandards::KEY)->lockForUpdate()->first();

                return ['standards' => EnvironmentStandards::save($db, $b)];
            }
            insist(in_array($sub, ['rule', 'devices'], true), 'Thao tác danh mục chuẩn không hợp lệ.');
            $clean = $sub === 'rule' ? $this->validatedRule($b['rule'] ?? null) : DeviceCatalog::validate($b['devices'] ?? null);
            $settings = $this->db->table('plld_settings');
            $settings->insertOrIgnore(['id' => $revisionKey, 'payload' => '{}', 'updated_at' => gmdate('c'), 'server_updated_ms' => 0]);
            $versions = unpackOcc($settings->where('id', $revisionKey)->lockForUpdate()->value('payload'));
            $key = $sub === 'rule' ? 'rulesRevision' : 'devicesRevision';
            $version = $versions[$key] ?? 0;
            $this->sameRevision($b, ['revision' => $version]);
            $versions[$key] = $version + 1;
            $db->saveSetting($revisionKey, $versions);
            if ($sub === 'rule') {
                $rules = $db->sharedRules();
                $rules[$clean['code']] = $clean;
                $db->saveSetting('occ_catalog:shared', $rules);

                return ['rules' => $rules, $key => $versions[$key]];
            }
            $db->saveSetting('occ_devices:shared', $clean);

            return ['devices' => $clean, $key => $versions[$key]];
        }
        if ($op === 'create') {
            $this->occAccess($admin);
            $rf = $this->projectReportFields($b);
            $id = $db->insert(
                'INSERT INTO occ_projects(company,name,agency,rules,report_number,company_rep,company_rep_title,company_address,survey_dates,agency_rep,agency_rep_title,agency_address,agency_phone) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [
                    field($b, 'company', 180), field($b, 'name', 180), field($b, 'agency', 200), packOcc($db->sharedRules()),
                    $rf['report_number'], $rf['company_rep'], $rf['company_rep_title'], $rf['company_address'], $rf['survey_dates'],
                    $rf['agency_rep'], $rf['agency_rep_title'], $rf['agency_address'], $rf['agency_phone'],
                ]
            );
            $this->saveProjectMeta($db, $id, $b['meta'] ?? []);
            $db->log($id, null, $op, $b);

            return ['id' => $id];
        }
        if ($op === 'clone') {
            $this->occAccess($admin);
            $sourceId = whole($b['source'] ?? null);
            $source = $db->one('SELECT * FROM occ_projects WHERE id=?', [$sourceId]);
            $company = field($b, 'company', 180, false) ?: $source['company'];
            $name = field($b, 'name', 180);
            $agency = field($b, 'agency', 200, false) ?: $source['agency'];
            $rulesRaw = ! empty($b['useSharedRules']) ? packOcc($db->sharedRules()) : $source['rules'];
            $rf = $this->projectReportFields($b, $source);
            $newId = $db->insert(
                'INSERT INTO occ_projects(company,name,agency,rules,report_number,company_rep,company_rep_title,company_address,survey_dates,agency_rep,agency_rep_title,agency_address,agency_phone) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [
                    $company, $name, $agency, $rulesRaw,
                    $rf['report_number'], $rf['company_rep'], $rf['company_rep_title'], $rf['company_address'], $rf['survey_dates'],
                    $rf['agency_rep'], $rf['agency_rep_title'], $rf['agency_address'], $rf['agency_phone'],
                ]
            );

            $sourceMeta = $db->projectMeta($sourceId);
            $metaInput = $b['meta'] ?? [];
            $this->saveProjectMeta($db, $newId, [
                'factory' => $metaInput['factory'] ?? $sourceMeta['factory'],
                'startDate' => $metaInput['startDate'] ?? '',
                'endDate' => $metaInput['endDate'] ?? '',
                'lead' => $metaInput['lead'] ?? $sourceMeta['lead'],
                'note' => $metaInput['note'] ?? ('Sao chép cấu trúc từ dự án #'.$sourceId.' ('.$source['name'].')'),
                'scheduleStatus' => 'planned',
            ]);

            $sourceJobs = $db->rows('SELECT * FROM occ_jobs WHERE project=? ORDER BY id', [$sourceId]);
            $conflicts = [];
            foreach ($sourceJobs as $sj) {
                $oldResult = unpackOcc($sj['result']);
                $targetRules = ! empty($b['useSharedRules']) ? $rulesRaw : $sj['rules'];
                $rules = unpackOcc($targetRules);
                $plan = $oldResult['plan'] ?? [];
                // Imported reports can mark multiple main indicators. Never pick one on behalf of the next survey.
                $byFactor = [];
                foreach ($plan as $item) {
                    $code = $item['code'];
                    $byFactor[$rules[$code]['factor'] ?? 'unknown'][] = $code;
                }
                $duplicates = array_filter($byFactor, static fn ($codes, $factor) => $factor !== 'unknown' && count($codes) > 1, ARRAY_FILTER_USE_BOTH);
                if ($duplicates) {
                    $conflicts[] = ['sourceJob' => $sj['id'], 'factors' => $duplicates];
                    $plan = array_values(array_filter($plan, static fn ($item) => ! isset($duplicates[$rules[$item['code']]['factor'] ?? 'unknown'])));
                }
                $cleanPlan = AssessmentPlan::structure($plan, $rules);
                $clonedResult = $cleanPlan ? packOcc(['plan' => $cleanPlan]) : null;
                $newJobId = $db->insert(
                    'INSERT INTO occ_jobs(project,factory,department,name,site,population,margin,basis,description,characteristics,rules,state,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
                    [$newId, $sj['factory'], $sj['department'], $sj['name'], $sj['site'], $sj['population'], $sj['margin'], $sj['basis'], $sj['description'] ?? null, $sj['characteristics'] ?? null, $targetRules, 'draft', $clonedResult]
                );
                $expert->pin($newJobId);
                foreach ($db->rows('SELECT name FROM occ_positions WHERE job=? ORDER BY id', [$sj['id']]) as $pos) {
                    $db->position($newJobId, $pos['name']);
                }
            }
            if (($b['copyMembers'] ?? true) === true) {
                foreach ($db->rows('SELECT user_id,role FROM occ_members WHERE project=?', [$sourceId]) as $mem) {
                    $db->grant($newId, (int) $mem['user_id'], $mem['role']);
                }
            }
            $db->log($newId, null, 'clone', ['source' => $sourceId, 'company' => $company, 'name' => $name, 'jobsCopied' => count($sourceJobs), 'conflicts' => $conflicts]);

            return ['id' => $newId, 'jobsCopied' => count($sourceJobs), 'conflicts' => $conflicts];
        }
        $pid = whole($b['project'] ?? null);
        $read = in_array($op, ['home', 'open', 'previewPlanCopy', 'task', 'survey', 'photo', 'history', 'audit', 'detail', 'report', 'reportPage', 'projectReport', 'projectQuality'], true);
        $project = $db->one('SELECT * FROM occ_projects WHERE id=?'.($read ? '' : ' FOR UPDATE'), [$pid]);
        $role = $admin ? 'admin' : $db->scalar('SELECT role FROM occ_members WHERE project=? AND user_id=?', [$pid, $uid]);
        $this->occAccess((bool) $role);
        $manager = $admin || $role === 'manager';
        $project['role'] = $role;
        $project['rules'] = unpackOcc($project['rules']);
        if ($op === 'home') {
            $res = ['project' => $project] + $db->home($pid, $manager);
            $res['expertAccess'] = $expert->access($pid, $admin);
            if (! empty($b['withOpen'])) {
                $reqJobId = ! empty($b['job']) ? (int) $b['job'] : null;
                $foundJob = null;
                foreach ($res['jobs'] as $jItem) {
                    if ($reqJobId !== null && (int) $jItem['id'] === $reqJobId) {
                        $foundJob = $jItem;
                        break;
                    }
                }
                $targetJob = $foundJob ?? ($res['jobs'][0] ?? null);
                $res['detail'] = $targetJob ? $this->openJobPayload($db, $pid, (int) $targetJob['id']) : null;
            }

            return $res;
        }
        if ($op === 'projectQuality') {
            return ProjectQuality::evaluate($db, $pid, $project);
        }
        if ($op === 'projectReport') {
            return $this->projectReport($db, $pid, $project, $b);
        }
        if (in_array($op, ['editProject', 'projectMeta'], true)) {
            $this->occAccess($op === 'editProject' ? $admin : $manager);
            $this->sameRevision($b, $project);
            // Preserve the last known identity for legacy reports without rewriting approved jobs.
            foreach ($db->rows("SELECT id,result FROM occ_jobs WHERE project=? AND state='approved'", [$pid]) as $approved) {
                $key = 'occ_report:'.$approved['id'];
                if (! isset(unpackOcc($approved['result'])['identity']) && ! $db->setting($key)) {
                    $db->saveSetting($key, $this->reportIdentity($project, $db->projectMeta($pid)));
                }
            }
        }
        if ($op === 'projectMeta') {
            $meta = $this->saveProjectMeta($db, $pid, $b['meta'] ?? $b);
            $db->sql('UPDATE occ_projects SET revision=revision+1 WHERE id=?', [$pid]);
            $db->log($pid, null, 'projectMeta', $meta);

            return ['meta' => $meta, 'revision' => $project['revision'] + 1];
        }
        if ($op === 'editProject') {
            $company = field($b, 'company', 180);
            $name = field($b, 'name', 180);
            $agency = field($b, 'agency', 200);
            $rf = $this->projectReportFields($b, $project);
            $db->sql(
                'UPDATE occ_projects SET company=?,name=?,agency=?,report_number=?,company_rep=?,company_rep_title=?,company_address=?,survey_dates=?,agency_rep=?,agency_rep_title=?,agency_address=?,agency_phone=?,revision=revision+1 WHERE id=?',
                [
                    $company, $name, $agency,
                    $rf['report_number'], $rf['company_rep'], $rf['company_rep_title'], $rf['company_address'], $rf['survey_dates'],
                    $rf['agency_rep'], $rf['agency_rep_title'], $rf['agency_address'], $rf['agency_phone'],
                    $pid,
                ]
            );
            $meta = ! empty($b['meta']) ? $this->saveProjectMeta($db, $pid, $b['meta']) : $db->projectMeta($pid);
            $db->log($pid, null, 'editProject', compact('company', 'name', 'agency', 'meta') + $rf);

            return ['revision' => $project['revision'] + 1, 'meta' => $meta];
        }
        if ($op === 'deleteProject') {
            $this->occAccess($admin);
            $this->sameRevision($b, $project);
            $lockedCount = (int) $db->scalar("SELECT COUNT(*) FROM occ_jobs WHERE project=? AND state IN ('confirmed','approved')", [$pid]);
            insist($lockedCount === 0, 'Dự án đã có hồ sơ nghề được xác nhận hoặc phê duyệt, không thể xóa.', 409);
            $jobIds = array_column($db->rows('SELECT id FROM occ_jobs WHERE project=?', [$pid]), 'id');
            if ($jobIds) {
                foreach (['occ_expert:job:', 'occ_reference:job:', 'occ_version:job:'] as $prefix) {
                    $this->db->table('plld_settings')->whereIn('id', array_map(fn ($id) => $prefix.$id, $jobIds))->delete();
                }
                $inJ = implode(',', array_fill(0, count($jobIds), '?'));
                $workerIds = array_column($db->rows('SELECT id FROM occ_workers WHERE project=?', [$pid]), 'id');
                if ($workerIds) {
                    $inW = implode(',', array_fill(0, count($workerIds), '?'));
                    $db->sql("DELETE FROM occ_photos WHERE worker IN ($inW)", $workerIds);
                    $db->sql("DELETE FROM occ_exposures WHERE worker IN ($inW)", $workerIds);
                    $db->sql("DELETE FROM occ_surveys WHERE worker IN ($inW)", $workerIds);
                    $db->sql("DELETE FROM occ_workers WHERE id IN ($inW)", $workerIds);
                }
                $db->sql("DELETE FROM occ_measures WHERE job IN ($inJ)", $jobIds);
                $db->sql("DELETE FROM occ_positions WHERE job IN ($inJ)", $jobIds);
            }
            $db->sql('DELETE FROM occ_audit WHERE project=?', [$pid]);
            $db->sql('DELETE FROM occ_jobs WHERE project=?', [$pid]);
            $db->sql('DELETE FROM occ_members WHERE project=?', [$pid]);
            $db->sql('DELETE FROM plld_settings WHERE id=?', ['occ_meta:'.$pid]);
            $db->sql('DELETE FROM plld_settings WHERE id=?', ['occ_expert:grants:'.$pid]);
            $db->sql('DELETE FROM occ_projects WHERE id=?', [$pid]);

            return ['deleted' => $pid];
        }
        if ($op === 'audit') {
            $rows = $db->rows('SELECT a.id,a.op,a.created,a.worker,a.job,u.username FROM occ_audit a JOIN plld_users u ON u.id=a.actor WHERE a.project=? AND a.id<? ORDER BY a.id DESC LIMIT 80', [$pid, $b['before'] ?? PHP_INT_MAX]);

            return compact('rows');
        }
        if ($op === 'detail') {
            $log = $db->one('SELECT payload FROM occ_audit WHERE project=? AND id=?', [$pid, whole($b['id'] ?? null)]);

            return ['data' => unpackOcc($log['payload'])];
        }
        if ($op === 'expertGrant') {
            $this->occAccess($admin);
            $this->sameRevision($b, $project);
            $userId = whole($b['userId'] ?? null);
            $enabled = $b['enabled'] ?? null;
            insist(is_bool($enabled), 'Chọn cấp hoặc thu hồi quyền.');
            $expert->grant($pid, $userId, $enabled);
            $db->sql('UPDATE occ_projects SET revision=revision+1 WHERE id=?', [$pid]);
            $db->log($pid, null, $op, compact('userId', 'enabled'));

            return [];
        }
        if (in_array($op, ['member', 'job', 'rule'], true)) {
            $this->occAccess($manager);
            $this->sameRevision($b, $project);
            $id = null;
            if ($op === 'member') {
                $target = $db->one("SELECT id FROM plld_users WHERE username=? AND role='staff' AND is_active=1", [field($b, 'username', 64)]);
                $new = field($b, 'role', 20);
                insist(in_array($new, ['manager', 'surveyor', 'technician', 'reviewer', 'approver', 'viewer', 'remove'], true), 'Sai vai trò.');
                $old = $db->scalar('SELECT role FROM occ_members WHERE project=? AND user_id=?', [$pid, $target['id']]);
                $this->occAccess($admin || ($new !== 'manager' && $old !== 'manager'));
                if ($old === 'approver' && $new !== 'approver') {
                    $expert->grant($pid, $target['id'], false);
                }
                if ($new === 'remove') {
                    $db->sql('DELETE FROM occ_members WHERE project=? AND user_id=?', [$pid, $target['id']]);
                } else {
                    $db->grant($pid, $target['id'], $new);
                }
            } elseif ($op === 'rule') {
                $this->occAccess($admin);
                $r = $this->validatedRule($b['rule'] ?? null);
                $rules = $project['rules'];
                insist(($rules[$r['code']]['version'] ?? null) !== $r['version'], 'Hãy đổi phiên bản khi sửa chỉ tiêu.');
                $rules[$r['code']] = $r;
                $db->sql('UPDATE occ_projects SET rules=? WHERE id=?', [packOcc($rules), $pid]);
            } else {
                $n = whole($b['population'] ?? null);
                $e = numberOf($b['margin'] ?? null, 0, 20);
                insist(round($e, 3) === $e, 'Sai số tối đa ba chữ số thập phân.');
                sampleSize($n, $e);
                $jt = $this->jobTextFields($b);
                $id = $db->insert('INSERT INTO occ_jobs(project,factory,department,name,site,population,margin,basis,description,characteristics,rules) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
                    [$pid, field($b, 'factory', 140), field($b, 'department', 140), field($b, 'name', 140), field($b, 'site', 140), $n, $e, field($b, 'basis'), $jt['description'], $jt['characteristics'], packOcc($project['rules'])]);
                $expert->pin($id);
            }
            $db->sql('UPDATE occ_projects SET revision=revision+1 WHERE id=?', [$pid]);
            $db->log($pid, $op === 'job' ? $id : null, $op, $b);

            return compact('id');
        }
        $jid = whole($b['job'] ?? null);
        $job = $db->one('SELECT * FROM occ_jobs WHERE project=? AND id=?'.($read ? '' : ' FOR UPDATE'), [$pid, $jid]);
        $job['rules'] = unpackOcc($job['rules']);
        $job['result'] = unpackOcc($job['result']);
        if ($op === 'task') {
            $this->occAccess($admin || $role === 'surveyor');
            $worker = whole($b['worker'] ?? null);
            $db->one('SELECT id FROM occ_workers WHERE job=? AND id=?', [$jid, $worker]);
            $plan = AssessmentPlan::codes($job['result']['plan'] ?? []);
            unset($job['result'], $project['rules']);
            $next = $db->scalar('SELECT w.id FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id WHERE w.job=? AND w.shift=(SELECT shift FROM occ_workers WHERE id=?) AND w.id<>? AND s.done=0 ORDER BY CASE WHEN s.modified IS NOT NULL THEN 0 ELSE 1 END, s.modified DESC, w.id LIMIT 1', [$jid, $worker, $worker]);

            return compact('project', 'job', 'next', 'plan') + ['devices' => $db->sharedDevices()];
        }
        if ($op === 'reportPage') {
            $this->sameRevision($b, $job);
            $after = whole($b['after'] ?? 0, 0, PHP_INT_MAX);
            $rows = $db->rows('SELECT s.worker,s.payload,w.minutes FROM occ_surveys s JOIN occ_workers w ON w.id=s.worker WHERE w.job=? AND w.id>? ORDER BY w.id LIMIT 50', [$jid, $after]);
            foreach ($rows as &$v) {
                $v['payload'] = unpackOcc($v['payload']);
                $v['inspection'] = $this->surveyInspection($job, $v['worker'], $v['payload'], $v['minutes']);
            }

            return compact('rows');
        }
        if (in_array($op, ['open', 'report'], true)) {
            if ($op === 'open') {
                return $this->openJobPayload($db, $pid, $jid, $job);
            }
            $this->sameRevision($b, $job);
            $detail = $this->openJobPayload($db, $pid, $jid, $job);
            $db->log($pid, $jid, $op, $b);
            $homeInfo = $db->home($pid, false);
            $jobs = $homeInfo['jobs'];
            $meta = $homeInfo['meta'];
            if ($job['state'] === 'approved' && ($b['kind'] ?? null) !== 6) {
                $identity = $job['result']['identity'] ?? $db->setting('occ_report:'.$jid);
                if ($identity) {
                    $project = $identity['project'] + $project;
                    $meta['projectCode'] = $identity['projectCode'];
                }
                $meta['legacyApproval'] = ! isset($job['result']['identity']);
            }

            unset($project['rules']);

            return compact('project', 'jobs', 'meta') + $detail;
        }
        $wid = null;
        $w = null;
        if (in_array($op, ['survey', 'history', 'photo', 'upload', 'save', 'recover', 'exposure'], true)) {
            $wid = whole($b['worker'] ?? null);
            $w = $db->surveys($jid, $wid)[0] ?? null;
            insist($w, 'Không có người này trong nghề.', 404);
            if ($op === 'survey') {
                return ['worker' => $w, 'inspection' => $this->surveyInspection($job, $wid, $w['payload'], $w['minutes'])];
            }
            if ($op === 'history') {
                return ['rows' => $db->rows("SELECT a.id,a.created,u.username,a.op FROM occ_audit a JOIN plld_users u ON u.id=a.actor WHERE a.worker=? AND a.op IN ('save','recover') ORDER BY a.id DESC LIMIT 100", [$wid])];
            }
            if ($op === 'photo') {
                return ['image' => 'data:image/jpeg;base64,'.base64_encode($db->one('SELECT image FROM occ_photos WHERE worker=? AND id=?', [$wid, whole($b['id'] ?? null)])['image'])];
            }
        }
        if ($op === 'forkJob') {
            $this->occAccess($manager);
            insist($job['state'] === 'approved', 'Chỉ tạo phiên bản mới từ hồ sơ nghề đã phê duyệt.');
            $newSite = field($b, 'site', 140);
            $correction = ($b['correction'] ?? false) === true;
            $version = [
                'fromJob' => $jid, 'fromRevision' => $job['revision'], 'site' => $newSite,
                'correction' => $correction, 'basis' => field($b, 'basis', 1000, $correction),
                'by' => $user['username'], 'at' => gmdate('c'),
            ];
            $cleanPlan = AssessmentPlan::structure($job['result']['plan'] ?? [], $project['rules']);
            $newJobId = $db->insert(
                'INSERT INTO occ_jobs(project,factory,department,name,site,population,margin,basis,description,characteristics,rules,state,result) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
                [$pid, $job['factory'], $job['department'], $job['name'], $newSite, $job['population'], $job['margin'], $job['basis'], $job['description'] ?? null, $job['characteristics'] ?? null, packOcc($project['rules']), 'draft', $cleanPlan ? packOcc(['plan' => $cleanPlan]) : null]
            );
            $expert->pin($newJobId);
            foreach ($db->rows('SELECT name FROM occ_positions WHERE job=? ORDER BY id', [$jid]) as $pos) {
                $db->position($newJobId, $pos['name']);
            }
            $db->sql('UPDATE occ_projects SET revision=revision+1 WHERE id=?', [$pid]);
            $db->saveSetting('occ_version:job:'.$newJobId, $version);
            $db->log($pid, $newJobId, 'forkJob', $version);

            return ['id' => $newJobId];
        }
        insist($job['state'] !== 'approved', 'Hồ sơ đã phê duyệt và khóa.', 409);
        $planActions = ['savePlan', 'previewPlanCopy', 'copyPlan'];
        $rights = [
            'admin' => ['applyRules'],
            'manager' => ['workers', 'removeWorker', 'editWorker', 'editJob', 'deleteJob', ...$planActions],
            'surveyor' => ['upload', 'save', 'recover'],
            'technician' => ['measures', 'editMeasure', 'deleteMeasure', 'exposure', 'expertPropose'],
            'reviewer' => ['calculate', 'confirm', 'return', 'expertReview', ...$planActions],
            'approver' => ['approve', 'return', 'expertDecide'],
        ];
        $this->occAccess(in_array($op, $admin ? array_merge(...array_values($rights)) : ($rights[$role] ?? []), true));
        if (in_array($op, ['expertPropose', 'expertReview', 'expertDecide'], true)) {
            $this->occAccess(! $admin);
        }
        insist($job['state'] !== 'confirmed' || in_array($op, ['return', 'approve'], true), 'Đã xác nhận. Hãy trả về sửa trước khi thay đổi.', 409);
        $out = [];
        $audit = $b;
        $state = 'draft';
        $result = null;
        if ($op === 'applyRules') {
            $this->sameRevision($b, $job);
            insist(($b['projectRevision'] ?? null) === $project['revision'], 'Danh mục đã thay đổi. Tải lại để kiểm tra.', 409);
            $started = $db->scalar('SELECT 1 FROM occ_workers WHERE job=? LIMIT 1', [$jid])
                || $db->scalar('SELECT 1 FROM occ_measures WHERE job=? LIMIT 1', [$jid]);
            insist(! $started && $job['state'] === 'draft', 'Chỉ cập nhật danh mục trước khi nhập người hoặc bộ đo.', 409);
            $plan = AssessmentPlan::selections($job['result']['plan'] ?? [], $project['rules']);
            $changed = [];
            foreach ($plan as $row) {
                foreach ([$row['code'], ...($row['supplementaryCodes'] ?? [])] as $code) {
                    if (! AssessmentPlan::sameRule($job['rules'][$code] ?? null, $project['rules'][$code])) {
                        $changed[] = $code;
                    }
                }
            }
            insist(! $changed || ($b['reviewedCodes'] ?? null) === $changed, 'Cần đối chiếu quy tắc đã đổi cho mã '.implode(', ', $changed).'.', 409);
            $db->sql('UPDATE occ_jobs SET rules=?,result=?,revision=revision+1 WHERE id=?', [
                packOcc($project['rules']), $plan ? packOcc(compact('plan')) : null, $jid,
            ]);
            $db->log($pid, $jid, $op, ['old' => $job['rules'], 'rules' => $project['rules'], 'reviewedCodes' => $changed]);

            return [];
        }
        if (in_array($op, $rights['surveyor'], true)) {
            if ($op === 'upload') {
                $bytes = base64_decode(field($b, 'image', 1500000), true);
                $imageInfo = @getimagesizefromstring((string) $bytes);
                insist($bytes && is_array($imageInfo) && $imageInfo[2] === IMAGETYPE_JPEG, 'Chỉ nhận ảnh JPEG tối đa 1 MB.');
                $code = field($b, 'code', 40);
                insist(isset($job['rules'][$code]), 'Sai mã chỉ tiêu.');
                $id = $db->insert('INSERT INTO occ_photos(worker,code,image) VALUES(?,?,?)', [$wid, $code, $bytes]);
                $db->log($pid, $jid, $op, compact('id', 'code'), $wid);

                return compact('id');
            }
            $this->sameRevision($b, $w);
            if ($op === 'recover') {
                $old = $db->one("SELECT payload FROM occ_audit WHERE worker=? AND id=? AND op IN ('save','recover')", [$wid, whole($b['id'] ?? null)]);
                $b['form'] = unpackOcc($old['payload'])['form'];
                $b['done'] = false;
            }
            $b += ['done' => false];
            insist(is_bool($b['done']), 'Trạng thái hoàn tất phiếu không hợp lệ.');
            $this->validateSource(is_array($b['form'] ?? null) ? $b['form'] : [], $w['payload']);
            $devices = array_column($db->sharedDevices(), null, 'code');
            if (is_array($b['form']['answers'] ?? null)) {
                foreach ($b['form']['answers'] as $code => &$answer) {
                    insist(is_array($answer), 'Câu trả lời không hợp lệ.');
                    $ruleGroup = $job['rules'][$code]['group'] ?? null;
                    if (! in_array($ruleGroup, ['B', 'C'], true)) {
                        unset($answer['deviceCode']);
                    }
                    $answer = DeviceCatalog::attach($devices, $answer, is_string($ruleGroup) ? $ruleGroup : 'B', $b['form']['times'] ?? null, $b['done']);
                }
                unset($answer);
            }
            $out = $this->saveSurvey($db, $job, $w, $b);
            $audit = ['revision' => $out['revision'], 'form' => $b['form'], 'done' => $b['done']];
        } else {
            $this->sameRevision($b, $job);
            if (in_array($op, ['expertPropose', 'expertReview', 'expertDecide'], true)) {
                insist($job['state'] === 'draft', 'Chỉ xử lý chuyên môn trên hồ sơ nháp.', 409);
                $check = $this->openJobPayload($db, $pid, $jid, $job)['check'];
                $audit = $expert->act($job, $user, $b, $check['issues']);
            } elseif ($op === 'previewPlanCopy' || $op === 'copyPlan') {
                insist($job['state'] === 'draft', 'Chỉ nhận phương án vào nghề đang ở trạng thái nháp.', 409);
                $sourceJob = whole($b['sourceJob'] ?? null);
                insist($sourceJob !== $jid, 'Hãy chọn một nghề khác trong cùng dự án.');
                $source = $db->one('SELECT revision,rules,result FROM occ_jobs WHERE project=? AND id=?'.($read ? '' : ' FOR UPDATE'), [$pid, $sourceJob]);
                $sourceRevision = $source['revision'];
                if (! $read) {
                    insist(($b['sourceRevision'] ?? null) === $sourceRevision, 'Nghề nguồn đã thay đổi. Xem lại phương án trước khi sao chép.', 409);
                }
                $rows = PlanCopy::preview(unpackOcc($source['result'])['plan'] ?? [], unpackOcc($source['rules']), $job);
                if ($read) {
                    return compact('sourceRevision', 'rows');
                }
                $added = PlanCopy::selected($rows, $b['codes'] ?? null, $job['rules']);
                $result = ['plan' => [...($job['result']['plan'] ?? []), ...$added]];
                $audit = compact('sourceJob', 'sourceRevision', 'added');
            } elseif ($op === 'savePlan') {
                insist($job['state'] === 'draft', 'Chỉ lập hoặc sửa phương án khi hồ sơ đang ở trạng thái thu thập.');
                $plan = $this->validatePlanLinks($jid, $b['plan'] ?? null);
                $plan = AssessmentPlan::fromRequest($plan, $job, ($b['planVersion'] ?? null) === 2);
                $cleanPlan = [];
                foreach ($plan as $row) {
                    $entry = ['code' => $row['code']];
                    if (isset($row['pulseMode'])) {
                        $entry['pulseMode'] = $row['pulseMode'];
                    }
                    if (array_key_exists('supplementaryCodes', $row)) {
                        $entry['supplementaryCodes'] = $row['supplementaryCodes'];
                    }
                    if (isset($row['worker'])) {
                        $entry['worker'] = $row['worker'];
                    }
                    if (! empty($row['sources'])) {
                        $entry['sources'] = $row['sources'];
                    }
                    if (isset($row['minutes']) && $row['minutes'] !== '') {
                        $entry['minutes'] = whole($row['minutes'], 0, 1440);
                    }
                    if (isset($row['reason']) && $row['reason'] !== '') {
                        $entry['reason'] = field($row, 'reason', 1000, false);
                    }
                    $cleanPlan[] = $entry + AssessmentPlan::timeSettings($row);
                }
                $result = ['plan' => $cleanPlan];
                $audit = $result;
            } elseif (in_array($op, ['calculate', 'confirm', 'approve', 'return'], true)) {
                $existing = $job['result'];
                if ($op === 'return') {
                    insist(in_array($job['state'], ['calculated', 'confirmed'], true), 'Chưa có kết quả.');
                    field($b, 'note');
                } else {
                    $plan = $op === 'calculate' ? ($b['plan'] ?? []) : ($existing['plan'] ?? []);
                    $plan = $this->validatePlanLinks($jid, $plan);
                    if ($op === 'calculate') {
                        $plan = AssessmentPlan::fromRequest($plan, $job, ($b['planVersion'] ?? null) === 2);
                    }
                    $d = $db->content($jid, $plan);
                    $result = inspectJob($job, $d['workers'], $d['measures'], $d['exposures'], $plan, $expert->state($jid));
                    if ($op === 'calculate') {
                        if ($job['state'] === 'calculated') {
                            insist(AssessmentPlan::codes($plan) === AssessmentPlan::codes($existing['plan'] ?? []),
                                'Hãy trả hồ sơ về nháp trước khi thay đổi chỉ tiêu chính hoặc tham khảo.', 409);
                        }
                        $state = $result['errors'] ? 'draft' : 'calculated';
                        $out['state'] = $state;
                    } else {
                        $expected = $op === 'approve' ? 'confirmed' : 'calculated';
                        insist($job['state'] === $expected && ! $result['errors'] && $result['lines'] == $existing['lines'] && $result['level'] === $existing['level'], 'Phải tính lại và soát xét đủ dữ liệu.', 409);
                        insist(($b['verified'] ?? false) === true, 'Cần kiểm tra căn cứ áp dụng và tính đại diện trước khi ký.');
                        $state = $op === 'approve' ? 'approved' : 'confirmed';
                        if ($op === 'approve') {
                            $result += $this->reviewDetails($db, $job, $result);
                            $result['identity'] = $this->reportIdentity($project, $db->projectMeta($pid));
                        }
                        $result['signatures'] = $existing['signatures'] ?? [];
                        $result['signatures'][$state] = ['by' => $user['username'], 'verified' => true, 'at' => gmdate('c'), 'note' => field($b, 'note')];
                    }
                    $audit = $result;
                }
            } else {
                if ($op === 'deleteJob') {
                    insist($job['state'] === 'draft', 'Chỉ xóa được nghề đang ở trạng thái thu thập nháp.', 409);
                    $workerIds = array_column($db->rows('SELECT id FROM occ_workers WHERE job=?', [$jid]), 'id');
                    if ($workerIds) {
                        $inW = implode(',', array_fill(0, count($workerIds), '?'));
                        $db->sql("DELETE FROM occ_photos WHERE worker IN ($inW)", $workerIds);
                        $db->sql("DELETE FROM occ_exposures WHERE worker IN ($inW)", $workerIds);
                        $db->sql("DELETE FROM occ_surveys WHERE worker IN ($inW)", $workerIds);
                        $db->sql("DELETE FROM occ_workers WHERE id IN ($inW)", $workerIds);
                    }
                    $db->sql('DELETE FROM occ_measures WHERE job=?', [$jid]);
                    $db->sql('DELETE FROM occ_positions WHERE job=?', [$jid]);
                    $db->sql('UPDATE occ_audit SET job=NULL WHERE job=?', [$jid]);
                    $db->sql('DELETE FROM occ_jobs WHERE id=?', [$jid]);
                    $db->sql('DELETE FROM plld_settings WHERE id IN (?,?,?)', ['occ_expert:job:'.$jid, 'occ_reference:job:'.$jid, 'occ_version:job:'.$jid]);
                    $db->sql('UPDATE occ_projects SET revision=revision+1 WHERE id=?', [$pid]);
                    $db->log($pid, null, 'deleteJob', ['deletedJob' => $jid, 'name' => $job['name'], 'site' => $job['site']]);

                    return ['deleted' => $jid];
                }
                $audit = $this->changeInputs($db, $job, $op, $b, $w ?? null);
                if ($op === 'editJob') {
                    $job['population'] = (int) $b['population'];
                    $job['margin'] = numberOf($b['margin']);
                }
                if (isset($job['result']['plan'])) {
                    $result = ['plan' => $job['result']['plan']];
                }
            }
        }
        if ($result === null && isset($job['result']['plan'])) {
            $result = ['plan' => $job['result']['plan']];
        }
        if ($op === 'return') {
            $result['returned'] = ['note' => $b['note'], 'by' => $user['username']];
        }
        if ($state === 'draft' && ! empty($result['plan']) && ! isset($result['errors'])) {
            $d = $db->content($jid, $result['plan']);
            $preview = inspectJob($job, $d['workers'], $d['measures'], $d['exposures'], $result['plan'], $expert->state($jid));
            $result['ready'] = ! $preview['errors'];
        }
        $db->sql('UPDATE occ_jobs SET revision=revision+1,state=?,result=? WHERE id=?', [$state, $result ? packOcc($result) : null, $jid]);
        $db->log($pid, $jid, $op, $audit, $wid ?? null);

        return $out + ['jobRevision' => $job['revision'] + 1];
    }

    private function reportIdentity(array $project, array $meta): array
    {
        return [
            'project' => array_intersect_key($project, array_flip([
                'company', 'agency', 'name',
                'report_number', 'company_rep', 'company_rep_title', 'company_address', 'survey_dates',
                'agency_rep', 'agency_rep_title', 'agency_address', 'agency_phone',
            ])),
            'projectCode' => $meta['projectCode'],
        ];
    }

    /**
     * @param  array<string, mixed>  $input
     * @param  array<string, mixed>  $defaults
     * @return array<string, string>
     */
    private function projectReportFields(array $input, array $defaults = []): array
    {
        $specs = [
            'report_number' => [80, ''],
            'company_rep' => [160, ''],
            'company_rep_title' => [120, ''],
            'company_address' => [300, ''],
            'survey_dates' => [180, ''],
            'agency_rep' => [160, 'Ông NGUYỄN VĂN THÀNH'],
            'agency_rep_title' => [120, 'Giám đốc'],
            'agency_address' => [300, '180/40 Nguyễn Hữu Cảnh, Phường Thạnh Mỹ Tây, Thành phố Hồ Chí Minh, Việt Nam.'],
            'agency_phone' => [60, '0915 549 148'],
        ];
        $out = [];
        foreach ($specs as $key => [$max, $fallback]) {
            if (array_key_exists($key, $input)) {
                $out[$key] = field($input, $key, $max, false);
            } else {
                $out[$key] = (string) ($defaults[$key] ?? $fallback);
            }
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $input
     * @param  array<string, mixed>  $defaults
     * @return array{description: string, characteristics: string}
     */
    private function jobTextFields(array $input, array $defaults = []): array
    {
        return [
            'description' => array_key_exists('description', $input)
                ? field($input, 'description', 4000, false)
                : (string) ($defaults['description'] ?? ''),
            'characteristics' => array_key_exists('characteristics', $input)
                ? field($input, 'characteristics', 4000, false)
                : (string) ($defaults['characteristics'] ?? ''),
        ];
    }

    /**
     * @param  array<string, mixed>  $project
     * @param  array<string, mixed>  $b
     * @return array<string, mixed>
     */
    private function projectReport(OccRepository $db, int $pid, array $project, array $b): array
    {
        $approvedOnly = ! empty($b['approvedOnly']);
        $jobs = [];
        $quality = ProjectQuality::evaluate($db, $pid, $project, static function (array $row, array $check, array $workers, ?array $identity, array $blockers, array $warnings) use (&$jobs, $approvedOnly): void {
            if ($approvedOnly && $row['state'] !== 'approved') {
                return;
            }
            if ($approvedOnly) {
                insist(! $blockers, 'Hồ sơ nghề "'.$row['name'].'" (#'.$row['id'].') chưa thể phát hành. '.implode(' ', $blockers), 422);
            }
            $row['rules'] = array_intersect_key($row['rules'], array_flip(array_column($check['lines'], 'code')));
            $jobs[] = [
                'job' => $row,
                'identity' => $row['state'] === 'approved' ? ($row['result']['identity'] ?? $identity) : null,
                'check' => $check,
                'warnings' => $warnings,
                'workers' => array_map(static fn (array $w): array => [
                    'id' => $w['id'], 'code' => $w['code'], 'name' => $w['name'],
                    'shift' => $w['shift'], 'minutes' => $w['minutes'],
                ], $workers),
            ];
        });
        $db->log($pid, null, 'projectReport', ['approvedOnly' => $approvedOnly, 'jobsCount' => count($jobs), 'readyForRelease' => $quality['readyForRelease']]);
        unset($project['rules']);

        return [
            'project' => $project,
            'meta' => $db->projectMeta($pid),
            'devices' => $db->sharedDevices(),
            'approvedOnly' => $approvedOnly,
            'validation' => [
                'readyForRelease' => $quality['readyForRelease'],
                'counts' => $quality['counts'],
                'blockerCount' => count($quality['blockers']),
                'warningCount' => count($quality['warnings']),
            ],
            'jobs' => $jobs,
        ];
    }

    private function validatedRule(mixed $rule): array
    {
        insist(is_array($rule), 'Chỉ tiêu không hợp lệ.');

        return ruleInput($rule);
    }

    private function validatePlanLinks(int $job, mixed $plan): array
    {
        insist(is_array($plan) && array_is_list($plan) && count($plan) <= 60, 'Danh sách yếu tố không hợp lệ.');
        $workers = $measures = [];
        foreach ($plan as &$row) {
            insist(is_array($row), 'Dòng phương án không hợp lệ.');
            if (isset($row['pulseMode'])) {
                insist(($row['code'] ?? null) === '12.1' && in_array($row['pulseMode'], ['record', 'shift'], true), 'Cách tổng hợp nhịp tim không hợp lệ.');
            }
            if (isset($row['worker']) && $row['worker'] !== '') {
                $row['worker'] = whole($row['worker']);
                $workers[$row['worker']] = true;
            } else {
                unset($row['worker']);
            }
            if (array_key_exists('sources', $row)) {
                $ids = $row['sources'];
                insist(is_array($ids) && array_is_list($ids), 'Danh sách bộ đo không hợp lệ.');
                $ids = array_map(fn ($id) => whole($id), $ids);
                insist(count($ids) === count(array_unique($ids)), 'Bộ đo bị chọn trùng.');
                $row['sources'] = $ids;
                foreach ($ids as $id) {
                    $measures[$id] = true;
                }
            }
        }
        foreach (['occ_workers' => $workers, 'occ_measures' => $measures] as $table => $ids) {
            if ($ids) {
                $found = $this->db->table($table)->where('job', $job)->whereIntegerInRaw('id', array_keys($ids))->count();
                insist($found === count($ids), 'Người lao động hoặc bộ đo không thuộc nghề đang chọn.');
            }
        }

        return $plan;
    }

    private function surveyInspection(array $job, int $worker, array $form, int $minutes): array
    {
        if ($job['state'] !== 'approved') {
            return EvidenceReview::survey($job['rules'], $form, $minutes);
        }

        // Only selected answers have a stored score. Never replay a later engine on a locked form.
        $answers = [];
        $counts = ['B' => 0, 'C' => 0];
        foreach ($form['answers'] ?? [] as $code => $answer) {
            $group = $job['rules'][$code]['group'] ?? null;
            if (! isset($counts[$group])) {
                continue;
            }
            $status = ($answer['status'] ?? '') ?: 'recorded';
            $answers[$code] = ['status' => $status];
            if ($code === '12.1' && ! empty($answer['individual']) && $status === 'recorded') {
                $answers[$code] = ['status' => 'sample', 'value' => $answer['value'] ?? null];
            }
            $counts[$group]++;
        }
        foreach ($job['result']['lines'] ?? [] as $line) {
            $code = $line['code'];
            if (($line['worker'] ?? null) != $worker || ! empty($line['samples']) || ! isset($answers[$code])) {
                continue;
            }
            $answers[$code] = ['status' => 'ok'] + array_intersect_key($line, array_flip(['base', 'value', 'formula', 'band']));
        }

        return compact('answers', 'counts') + ['errors' => []];
    }

    private function reviewDetails(OccRepository $db, array $job, array $check): array
    {
        $reference = $db->setting('occ_reference:job:'.$job['id']);
        $origin = $db->setting('occ_version:job:'.$job['id']);
        if (! empty($origin['correction'])) {
            $original = $db->one("SELECT result FROM occ_jobs WHERE project=? AND id=? AND state='approved'", [$job['project'], $origin['fromJob']]);
            $reference = ['rows' => ReferenceSheet::scoredRows(unpackOcc($original['result']))];
        }

        return [
            'findings' => EvidenceReview::findings($job['rules'], $check, $reference),
            'differences' => ReferenceSheet::differences($reference, $check),
            'origin' => $origin,
        ];
    }

    private function openJobPayload(OccRepository $db, int $pid, int $jid, ?array $preloadedJob = null): array
    {
        if ($preloadedJob === null) {
            $job = $db->one('SELECT * FROM occ_jobs WHERE project=? AND id=?', [$pid, $jid]);
            $job['rules'] = unpackOcc($job['rules']);
            $job['result'] = unpackOcc($job['result']);
        } else {
            $job = $preloadedJob;
        }
        $d = $db->content($jid, $job['result']['plan'] ?? []);
        $state = (new ExpertReview($db, $this->db))->state($jid);
        foreach ($d['workers'] as &$person) {
            if (! $person['author']) {
                $person['missing'] = ['Chưa nhập phiếu'];
            }
        }
        unset($person);
        $check = ProjectQuality::check($job, $d, $state);
        if ($job['state'] !== 'approved') {
            $check += $this->reviewDetails($db, $job, $check);
            if ($job['state'] === 'draft' && $check['errors']) {
                $check['suggestions'] = EvidenceReview::suggestions($job['rules'], $check, $d, $db->completedSurveys($jid, $d['workers']));
            }
        }
        foreach ($d['workers'] as &$w) {
            unset($w['payload']);
        }
        unset($w);

        return compact('job', 'check') + $d + ['expert' => ['history' => $state['history'] ?? []]];
    }

    /** Only a server-imported record may retain a report source. */
    private function validateSource(array $input, array $original = []): void
    {
        $mode = $input['sourceMode'] ?? 'field';
        insist(in_array($mode, ['field', 'summary'], true) && $mode === ($original['sourceMode'] ?? 'field'),
            'Không thể đổi nguồn dữ liệu thực địa và báo cáo tổng hợp khi nhập hoặc sửa.');
        if ($mode === 'summary') {
            insist(field($input, 'surveyDates', 180) === ($original['surveyDates'] ?? null), 'Ngày khảo sát phải khớp báo cáo nguồn.');
            insist(($input['times'] ?? null) === [] && empty($input['deviceCode']) && ! isset($input['standardId']),
                'Nguồn tổng hợp không có giờ đo thực địa để tra thiết bị hay quy chuẩn tự động.');
        }
    }

    private function saveSurvey(OccRepository $db, array $job, array $w, array $b): array
    {
        $form = $b['form'] ?? null;
        insist(is_array($form) && is_array($form['answers'] ?? null) && strlen(packOcc($form)) <= 250000, 'Phiếu thiếu nội dung hoặc vượt 250 KB.');
        foreach ($form['answers'] as $code => $a) {
            insist(is_array($a) && isset($job['rules'][$code]) && $job['rules'][$code]['group'] !== 'A', 'Sai chỉ tiêu khảo sát.');
            field($a, 'note', 1000, false);
            field($a, 'reportedPercent', 32, false);
            insist(in_array($a['sourceCode'] ?? '', ['', '22.1', '22.2'], true), 'Sai mã chế độ lao động trên biên bản.');
            insist(is_string($a['observations'] ?? '') && mb_strlen($a['observations'] ?? '') <= 2000, 'Ghi nhận khảo sát tối đa 2.000 ký tự.');
            insist(in_array($a['status'] ?? '', ['', 'pending', 'na'], true), 'Trạng thái phiếu không hợp lệ.');
            if (! empty($a['photo'])) {
                $db->one('SELECT id FROM occ_photos WHERE id=? AND worker=? AND code=?', [whole($a['photo']), $w['id'], $code]);
            }
        }
        $inspection = EvidenceReview::survey($job['rules'], $form, $w['minutes']);
        $done = $b['done'];
        if ($done) {
            insist(! $inspection['errors'], implode(' · ', array_slice($inspection['errors'], 0, 5)));
        }
        $db->sql('UPDATE occ_surveys SET missing=?,payload=?,done=?,author=?,modified=?,revision=revision+1,b_count=?,c_count=? WHERE worker=?',
            [packOcc($inspection['errors']), packOcc($form), (int) $done, $db->uid, now('UTC'), $inspection['counts']['B'], $inspection['counts']['C'], $w['id']]);

        return ['inspection' => $inspection, 'revision' => $w['revision'] + 1];
    }

    private function changeInputs(OccRepository $db, array $job, string $op, array $b, ?array $w): array
    {
        $jid = $job['id'];
        $pid = $job['project'];
        if ($op === 'editJob') {
            $n = whole($b['population'] ?? null);
            $e = numberOf($b['margin'] ?? null, 0, 20);
            sampleSize($n, $e);
            insist($n >= $db->scalar('SELECT COUNT(*) FROM occ_workers WHERE job=?', [$jid]), 'Tổng số người làm nghề không được ít hơn danh sách đã nhập.');
            insist($e === round($e, 3), 'Tối đa ba số thập phân.');
            $factory = isset($b['factory']) ? field($b, 'factory', 140) : $job['factory'];
            $department = isset($b['department']) ? field($b, 'department', 140) : $job['department'];
            $name = isset($b['name']) ? field($b, 'name', 140) : $job['name'];
            $site = isset($b['site']) ? field($b, 'site', 140) : $job['site'];
            $jt = $this->jobTextFields($b, $job);
            $db->sql('UPDATE occ_jobs SET factory=?,department=?,name=?,site=?,population=?,margin=?,basis=?,description=?,characteristics=? WHERE id=?',
                [$factory, $department, $name, $site, $n, $e, field($b, 'basis'), $jt['description'], $jt['characteristics'], $jid]);

            return $b;
        }
        if ($op === 'removeWorker' || $op === 'editWorker') {
            $id = whole($b['worker'] ?? null);
            $old = $db->surveys($jid, $id)[0] ?? null;
            insist($old, 'Không tìm thấy người lao động trong nghề.', 404);
            if ($op === 'removeWorker') {
                insist(! in_array($id, array_column($job['result']['plan'] ?? [], 'worker')), 'Hãy bỏ chọn người đại diện trong phương án trước khi gỡ.');
                insist(! $old['author'] && ! $old['payload'] && ! $old['done'] && ! $db->scalar('SELECT 1 FROM occ_exposures WHERE worker=?', [$id]) && ! $db->scalar('SELECT 1 FROM occ_photos WHERE worker=?', [$id]), 'Chỉ gỡ người chưa có phiếu khảo sát hoặc dữ liệu liên kết.');
                $db->sql('DELETE FROM occ_surveys WHERE worker=?', [$id]);
                $db->sql('DELETE FROM occ_workers WHERE id=?', [$id]);
            } else {
                $newMinutes = whole($b['minutes'] ?? null, 1, 1440);
                $exposureSum = (int) $db->scalar('SELECT COALESCE(SUM(minutes), 0) FROM occ_exposures WHERE worker=?', [$id]);
                insist($exposureSum <= $newMinutes, "Tổng phút tiếp xúc đã phân bổ ($exposureSum phút) vượt quá thời lượng ca mới ($newMinutes phút).");
                $fields = [field($b, 'code', 64), field($b, 'name', 160), field($b, 'shift', 64), $newMinutes];
                if ($fields !== [$old['code'], $old['name'], $old['shift'], (int) $old['minutes']]) {
                    $db->sql('UPDATE occ_workers SET code=?,name=?,shift=?,minutes=? WHERE id=?', [...$fields, $id]);
                    // Invalidate open survey forms, including those opened before the first save.
                    $db->sql('UPDATE occ_surveys SET revision=revision+1 WHERE worker=?', [$id]);
                }
                if ($old['payload'] && $newMinutes !== (int) $old['minutes']) {
                    $inspection = inspectSurvey($job['rules'], $old['payload'], $newMinutes);
                    $nextDone = $old['done'] && empty($inspection['errors']) ? 1 : 0;
                    $db->sql('UPDATE occ_surveys SET b_count=?,c_count=?,missing=?,done=? WHERE worker=?', [
                        $inspection['counts']['B'], $inspection['counts']['C'], packOcc($inspection['errors']), $nextDone, $id,
                    ]);
                }
            }

            return ['previous' => $old, 'input' => $b];
        }
        if ($op === 'editMeasure') {
            $id = whole($b['id'] ?? null);
            $old = $db->one('SELECT * FROM occ_measures WHERE id=? AND job=?', [$id, $jid]);
            $row = is_array($b['row'] ?? null) ? $b['row'] : $b;
            $this->validateSource($row, unpackOcc($old['payload']));
            if ((unpackOcc($old['payload'])['readingMode'] ?? null) === 'raw') {
                insist(isset($row['readingMode']), 'Hãy cập nhật ứng dụng để sửa bộ đo có quy đổi.');
            }
            $code = field($row, 'code', 40);
            $r = $job['rules'][$code] ?? null;
            insist($r && $r['group'] === 'A', 'Không có mã A này trong danh mục.');
            $row = EnvironmentStandards::apply(EnvironmentStandards::catalog($db), $row, $r, unpackOcc($old['payload']));
            measureResult($r, $row, true);
            $pos = $db->position($jid, field($row, 'position', 140));
            $shift = field($row, 'shift', 64);
            $payloadData = [
                'code' => $code,
                'position' => field($row, 'position', 140),
                'shift' => $shift,
                'times' => $row['times'],
                'values' => $row['values'],
                'pick' => $row['pick'],
                'basis' => field($row, 'basis'),
            ];
            foreach (['sourceMode', 'surveyDates', 'humidity', 'wind', 'scope', 'readingMode', 'standardLimit', 'standardRef', 'readingUnit', 'standardId', 'standardVersion', 'standardParameter', 'twaBasis', 'ppmWeight', 'appliedRef'] as $optKey) {
                if (($row[$optKey] ?? '') !== '') {
                    $payloadData[$optKey] = $row[$optKey];
                }
            }
            $payloadData['deviceCode'] = $row['deviceCode'] ?? '';
            $payloadData = DeviceCatalog::attach(array_column($db->sharedDevices(), null, 'code'), $payloadData, 'A', $row['times']);
            $db->sql('UPDATE occ_measures SET position_id=?,shift=?,code=?,measured=?,payload=? WHERE id=? AND job=?',
                [$pos, $shift, $code, $row['times'][0] ?? $old['measured'], packOcc($payloadData), $id, $jid]);

            return ['previous' => $old, 'updated' => $payloadData + ['id' => $id]];
        }
        if ($op === 'deleteMeasure') {
            $id = whole($b['id'] ?? null);
            $old = $db->one('SELECT * FROM occ_measures WHERE id=? AND job=?', [$id, $jid]);
            foreach ($job['result']['plan'] ?? [] as $selection) {
                insist(! in_array($id, $selection['sources'] ?? []), 'Hãy bỏ chọn bộ đo trong phương án trước khi xóa.');
            }
            $db->sql('DELETE FROM occ_measures WHERE id=?', [$id]);

            return $old;
        }
        $rows = $b['rows'] ?? null;
        insist(is_array($rows) && array_is_list($rows) && count($rows) <= 5000 && ($rows || $op === 'exposure'), 'Mỗi lần nhập tối đa 5.000 dòng.');
        if ($op === 'workers') {
            $total = $db->scalar('SELECT COUNT(*) FROM occ_workers WHERE job=?', [$jid]);
            insist($total + count($rows) <= $job['population'], 'Danh sách vượt tổng số người làm nghề.');
        }
        if ($op === 'exposure') {
            $previous = $db->rows('SELECT * FROM occ_exposures WHERE worker=?', [$w['id']]);
            $db->sql('DELETE FROM occ_exposures WHERE worker=?', [$w['id']]);
        }
        $devices = $op === 'measures' ? array_column($db->sharedDevices(), null, 'code') : [];
        $standards = $op === 'measures' ? EnvironmentStandards::catalog($db) : [];
        $totalMinutes = 0;
        foreach ($rows as $i => $row) {
            try {
                insist(is_array($row), 'Dữ liệu dòng không hợp lệ.');
                if ($op === 'workers') {
                    $id = $db->insert('INSERT INTO occ_workers(project,job,code,name,shift,minutes) VALUES(?,?,?,?,?,?)',
                        [$pid, $jid, field($row, 'code', 64), field($row, 'name', 160), field($row, 'shift', 64), whole($row['minutes'] ?? null, 1, 1440)]);
                    $db->sql("INSERT INTO occ_surveys(worker,payload) VALUES(?,'{}')", [$id]);
                    $rows[$i]['id'] = $id;
                } elseif ($op === 'measures') {
                    $code = field($row, 'code', 40);
                    $r = $job['rules'][$code] ?? null;
                    insist($r && $r['group'] === 'A', 'Không có mã A này trong danh mục.');
                    $this->validateSource($row);
                    $row = EnvironmentStandards::apply($standards, $row, $r);
                    measureResult($r, $row, true);
                    $pos = $db->position($jid, field($row, 'position', 140));
                    $rows[$i] = $row = DeviceCatalog::attach($devices, $row, 'A', $row['times']);
                    $rows[$i]['id'] = $db->insert('INSERT INTO occ_measures(job,position_id,shift,code,measured,payload) VALUES(?,?,?,?,?,?)',
                        [$jid, $pos, field($row, 'shift', 64), $code, $row['times'][0] ?? '', packOcc($row)]);
                } elseif ($op === 'exposure') {
                    $minutes = whole($row['minutes'] ?? null, 1, $w['minutes']);
                    $totalMinutes += $minutes;
                    insist($totalMinutes <= $w['minutes'], 'Vượt tổng phút trong ca.');
                    $position = $db->position($jid, field($row, 'position', 140));
                    $db->sql('INSERT INTO occ_exposures VALUES(?,?,?,?,?)', [$jid, $w['id'], $position, $minutes, field($row, 'basis')]);
                }
            } catch (DomainException $e) {
                throw new DomainException('Dòng '.($i + 1).' · '.$e->getMessage());
            }
        }

        return ['rows' => $rows, 'previous' => $previous ?? []];
    }

    private function saveProjectMeta(OccRepository $db, int $pid, array $input): array
    {
        $current = $db->projectMeta($pid);
        $input += $current;
        $status = $input['scheduleStatus'];
        insist(in_array($status, ['planned', 'in_progress', 'completed', 'paused'], true), 'Trạng thái lịch khảo sát không hợp lệ.');
        $start = field($input, 'startDate', 10, false);
        $end = field($input, 'endDate', 10, false);
        foreach ([$start, $end] as $date) {
            insist($date === '' || (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/D', $date, $parts)
                && checkdate((int) $parts[2], (int) $parts[3], (int) $parts[1])), 'Ngày khảo sát không hợp lệ.');
        }
        insist($start === '' || $end === '' || $start <= $end, 'Ngày kết thúc phải từ ngày bắt đầu trở đi.');
        $meta = [
            'projectCode' => field($input, 'projectCode', 64, false) ?: $current['projectCode'],
            'factory' => field($input, 'factory', 140, false),
            'startDate' => $start,
            'endDate' => $end,
            'scheduleStatus' => $status,
            'lead' => field($input, 'lead', 140, false),
            'note' => field($input, 'note', 1000, false),
        ];
        $db->saveSetting('occ_meta:'.$pid, $meta);

        return $meta;
    }

    /**
     * @param  array<string, mixed>  $b
     * @return array<string, mixed>
     */
    private function myTasks(OccRepository $db, bool $admin, int $uid, array $b): array
    {
        $projects = $admin
            ? $db->rows('SELECT id,company,name FROM occ_projects ORDER BY id DESC')
            : $db->rows(
                "SELECT p.id,p.company,p.name FROM occ_projects p JOIN occ_members m ON m.project=p.id WHERE m.user_id=? AND m.role='surveyor' ORDER BY p.id DESC",
                [$uid]
            );

        if ($projects === []) {
            return [
                'projects' => [],
                'currentProjectId' => 0,
                'denied' => false,
                'jobs' => [],
                'shifts' => [],
                'counts' => ['total' => 0, 'done' => 0],
                'rows' => [],
                'pagination' => ['page' => 1, 'lastPage' => 1, 'total' => 0],
            ];
        }

        $requestedPid = isset($b['project']) && is_numeric($b['project']) ? (int) $b['project'] : 0;
        $allowedIds = array_map(static fn (array $p): int => (int) $p['id'], $projects);
        if ($requestedPid > 0 && ! in_array($requestedPid, $allowedIds, true)) {
            return [
                'projects' => $projects,
                'currentProjectId' => 0,
                'denied' => true,
                'jobs' => [],
                'shifts' => [],
                'counts' => ['total' => 0, 'done' => 0],
                'rows' => [],
                'pagination' => ['page' => 1, 'lastPage' => 1, 'total' => 0],
            ];
        }

        $currentPid = $requestedPid > 0 ? $requestedPid : (int) $projects[0]['id'];
        $jobs = $db->rows(
            'SELECT id,factory,department,name,site,state FROM occ_jobs WHERE project=? ORDER BY name,id',
            [$currentPid]
        );

        $filterJob = isset($b['job']) && is_numeric($b['job']) ? (int) $b['job'] : 0;
        $filterShift = field($b, 'shift', 64, false);
        $showAll = ! empty($b['all']);
        $search = field($b, 'query', 160, false);
        $page = max(1, isset($b['page']) && is_numeric($b['page']) ? (int) $b['page'] : 1);
        $perPage = 25;

        $whereBase = 'WHERE w.project=? AND w.project=j.project';
        $argsBase = [$currentPid];
        if ($filterJob > 0) {
            $whereBase .= ' AND w.job=?';
            $argsBase[] = $filterJob;
        }

        $shiftRows = $db->rows(
            "SELECT DISTINCT w.shift FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id JOIN occ_jobs j ON j.id=w.job $whereBase ORDER BY w.shift",
            $argsBase
        );
        $shifts = array_values(array_map(static fn (array $r): string => (string) $r['shift'], $shiftRows));

        if ($filterShift !== '') {
            $whereBase .= ' AND w.shift=?';
            $argsBase[] = $filterShift;
        }

        $countSummary = $db->rows(
            "SELECT COUNT(*) total, COALESCE(SUM(CASE WHEN s.done=1 THEN 1 ELSE 0 END),0) done FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id JOIN occ_jobs j ON j.id=w.job $whereBase",
            $argsBase
        )[0] ?? ['total' => 0, 'done' => 0];

        $whereList = $whereBase;
        $argsList = $argsBase;
        if (! $showAll) {
            $whereList .= " AND s.done=0 AND j.state NOT IN ('approved','confirmed')";
        }
        if ($search !== '') {
            $term = '%'.$search.'%';
            $whereList .= ' AND (w.name LIKE ? OR w.code LIKE ?)';
            $argsList[] = $term;
            $argsList[] = $term;
        }

        $filteredTotal = (int) ($db->scalar(
            "SELECT COUNT(*) FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id JOIN occ_jobs j ON j.id=w.job $whereList",
            $argsList
        ) ?? 0);

        $lastPage = max(1, (int) ceil($filteredTotal / $perPage));
        $safePage = min($page, $lastPage);
        $offset = ($safePage - 1) * $perPage;

        $rows = $db->rows(
            "SELECT w.id,w.code,w.name,w.shift,w.job,j.name title,j.site,s.revision,s.done,s.modified,j.state FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id JOIN occ_jobs j ON j.id=w.job $whereList ORDER BY s.done ASC, CASE WHEN s.modified IS NOT NULL THEN 0 ELSE 1 END ASC, s.modified DESC, w.id ASC LIMIT $perPage OFFSET $offset",
            $argsList
        );

        return [
            'projects' => $projects,
            'currentProjectId' => $currentPid,
            'denied' => false,
            'jobs' => $jobs,
            'shifts' => $shifts,
            'counts' => [
                'total' => (int) $countSummary['total'],
                'done' => (int) $countSummary['done'],
            ],
            'rows' => $rows,
            'pagination' => [
                'page' => $safePage,
                'lastPage' => $lastPage,
                'total' => $filteredTotal,
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $b
     * @return array<string, mixed>
     */
    private function systemAudit(OccRepository $db, array $b): array
    {
        $filterProject = isset($b['project']) && is_numeric($b['project']) ? (int) $b['project'] : 0;
        $filterOp = field($b, 'action', 32, false);
        $search = field($b, 'query', 160, false);
        $page = max(1, isset($b['page']) && is_numeric($b['page']) ? (int) $b['page'] : 1);
        $perPage = 30;

        $clauses = ['1=1'];
        $args = [];
        if ($filterProject > 0) {
            $clauses[] = 'a.project=?';
            $args[] = $filterProject;
        }
        if ($filterOp !== '') {
            $clauses[] = 'a.op=?';
            $args[] = $filterOp;
        }
        if ($search !== '') {
            $term = '%'.$search.'%';
            $clauses[] = '(p.company LIKE ? OR p.name LIKE ? OR u.username LIKE ? OR u.full_name LIKE ? OR COALESCE(j.name,\'\') LIKE ?)';
            array_push($args, $term, $term, $term, $term, $term);
        }

        $where = implode(' AND ', $clauses);
        $total = (int) ($db->scalar(
            "SELECT COUNT(*) FROM occ_audit a JOIN occ_projects p ON p.id=a.project JOIN plld_users u ON u.id=a.actor LEFT JOIN occ_jobs j ON j.id=a.job WHERE $where",
            $args
        ) ?? 0);

        $lastPage = max(1, (int) ceil($total / $perPage));
        $safePage = min($page, $lastPage);
        $offset = ($safePage - 1) * $perPage;

        $rows = $db->rows(
            "SELECT a.id,a.project,p.company,p.name project_name,a.job,j.name job_name,a.worker,a.op,a.created,u.username,u.full_name FROM occ_audit a JOIN occ_projects p ON p.id=a.project JOIN plld_users u ON u.id=a.actor LEFT JOIN occ_jobs j ON j.id=a.job WHERE $where ORDER BY a.id DESC LIMIT $perPage OFFSET $offset",
            $args
        );

        return [
            'rows' => $rows,
            'pagination' => [
                'page' => $safePage,
                'lastPage' => $lastPage,
                'total' => $total,
            ],
        ];
    }
}
