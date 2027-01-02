<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

use Illuminate\Database\Connection;

final class OccRepository
{
    public function __construct(private Connection $db, public int $uid) {}

    public function sql(string $sql, array $args = []): bool
    {
        return $this->db->statement($sql, $args);
    }

    public function scalar(string $sql, array $args = [])
    {
        return $this->db->scalar($sql, $args);
    }

    public function one(string $sql, array $args = []): array
    {
        if ($this->db->getDriverName() === 'sqlite') {
            $sql = str_replace(' FOR UPDATE', '', $sql);
        }
        $row = $this->db->selectOne($sql, $args);
        insist($row, 'Không tìm thấy dữ liệu trong phạm vi được cấp.', 404);

        return (array) $row;
    }

    public function rows(string $sql, array $args = []): array
    {
        return array_map(fn ($row) => (array) $row, $this->db->select($sql, $args));
    }

    public function insert(string $sql, array $args): int
    {
        $this->db->insert($sql, $args);

        return (int) $this->db->getPdo()->lastInsertId();
    }

    public function log(int $project, ?int $job, string $op, array $data, ?int $worker = null): int
    {
        return $this->db->table('occ_audit')->insertGetId(compact('project', 'job', 'worker', 'op') + [
            'actor' => $this->uid, 'created' => now('UTC'), 'payload' => packOcc($data),
        ]);
    }

    public function setting(string $id): ?array
    {
        $raw = $this->db->table('plld_settings')->where('id', $id)->value('payload');

        return $this->decodeSetting($raw);
    }

    private function decodeSetting(mixed $raw): ?array
    {
        if (! is_string($raw) || $raw === '') {
            return null;
        }
        $decoded = json_decode($raw, true);

        return is_array($decoded) ? $decoded : null;
    }

    public function saveSetting(string $id, array $payload): void
    {
        $now = gmdate('c');
        $ms = (int) round(microtime(true) * 1000);
        $this->db->table('plld_settings')->updateOrInsert(
            ['id' => $id],
            ['payload' => packOcc($payload), 'updated_at' => $now, 'server_updated_ms' => $ms]
        );
    }

    public function sharedRules(): array
    {
        return $this->setting('occ_catalog:shared') ?? occCatalog();
    }

    public function sharedDevices(): array
    {
        return $this->setting('occ_devices:shared') ?? [];
    }

    public function projectMeta(int $project): array
    {
        return $this->projectMetaWithDefaults($project, $this->setting('occ_meta:'.$project) ?? []);
    }

    private function projectMetaWithDefaults(int $project, array $saved): array
    {
        return [
            'projectCode' => $saved['projectCode'] ?? sprintf('PLLD-%s-%03d', date('Y'), $project),
            'factory' => $saved['factory'] ?? '',
            'startDate' => $saved['startDate'] ?? '',
            'endDate' => $saved['endDate'] ?? '',
            'scheduleStatus' => $saved['scheduleStatus'] ?? 'in_progress',
            'lead' => $saved['lead'] ?? '',
            'note' => $saved['note'] ?? '',
        ];
    }

    public function enrichedProjects(bool $admin, int $uid): array
    {
        $projects = $this->rows(
            "SELECT p.id,p.company,p.name,p.agency,p.revision,p.report_number,p.company_rep,p.company_rep_title,p.company_address,p.survey_dates,p.agency_rep,p.agency_rep_title,p.agency_address,p.agency_phone,CASE WHEN CAST(? AS SIGNED)=1 THEN 'admin' ELSE m.role END role FROM occ_projects p LEFT JOIN occ_members m ON m.project=p.id AND m.user_id=? WHERE CAST(? AS SIGNED)=1 OR m.user_id IS NOT NULL ORDER BY p.id DESC",
            [(int) $admin, $uid, (int) $admin]
        );
        if (! $projects) {
            return [];
        }
        $ids = array_column($projects, 'id');
        $schedules = $this->db->table('plld_settings')
            ->whereIn('id', array_map(fn ($id) => 'occ_meta:'.$id, $ids))
            ->pluck('payload', 'id');
        $in = implode(',', array_fill(0, count($ids), '?'));

        $jobs = $this->rows("SELECT id,project,factory,department,name,site,population,margin,state,result FROM occ_jobs WHERE project IN ($in) ORDER BY id", $ids);
        $workerStats = $this->rows(
            "SELECT w.project,COUNT(*) total,SUM(CASE WHEN s.done=1 THEN 1 ELSE 0 END) done,SUM(CASE WHEN s.b_count>0 THEN 1 ELSE 0 END) b_done,SUM(CASE WHEN s.c_count>0 THEN 1 ELSE 0 END) c_done FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id WHERE w.project IN ($in) GROUP BY w.project",
            $ids
        );
        $jobWorkerStats = $this->rows(
            "SELECT w.job,COUNT(*) total,SUM(CASE WHEN s.done=1 THEN 1 ELSE 0 END) done FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id WHERE w.project IN ($in) GROUP BY w.job",
            $ids
        );
        $measureStats = $this->rows(
            "SELECT j.project,COUNT(m.id) cnt FROM occ_jobs j JOIN occ_measures m ON m.job=j.id WHERE j.project IN ($in) GROUP BY j.project",
            $ids
        );

        $wByProj = [];
        foreach ($workerStats as $ws) {
            $wByProj[(int) $ws['project']] = $ws;
        }
        $wByJob = [];
        foreach ($jobWorkerStats as $jws) {
            $wByJob[(int) $jws['job']] = [
                'total' => (int) $jws['total'],
                'done' => (int) $jws['done'],
            ];
        }
        $mByProj = [];
        foreach ($measureStats as $ms) {
            $mByProj[(int) $ms['project']] = (int) $ms['cnt'];
        }
        $jobsByProj = [];
        foreach ($jobs as $j) {
            $jobsByProj[(int) $j['project']][] = $j;
        }

        foreach ($projects as &$p) {
            $pid = (int) $p['id'];
            $meta = $this->projectMetaWithDefaults($pid, $this->decodeSetting($schedules->get('occ_meta:'.$pid)) ?? []);
            $pJobs = $jobsByProj[$pid] ?? [];
            $factories = [];
            if ($meta['factory'] !== '') {
                $factories[$meta['factory']] = true;
            }
            $population = 0;
            $required = 0;
            $approved = 0;
            $classified = 0;
            $planned = 0;
            $levels = ['I' => 0, 'II' => 0, 'III' => 0, 'IV' => 0, 'V' => 0, 'VI' => 0];
            $jobsSummary = [];
            foreach ($pJobs as $j) {
                $jid = (int) $j['id'];
                if ($j['factory'] !== '') {
                    $factories[$j['factory']] = true;
                }
                $population += (int) $j['population'];
                $reqSample = sampleSize((int) $j['population'], (float) $j['margin']);
                $required += $reqSample;
                if ($j['state'] === 'approved') {
                    $approved++;
                }
                if (in_array($j['state'], ['calculated', 'confirmed', 'approved'], true)) {
                    $classified++;
                }
                $res = unpackOcc($j['result']);
                if (! empty($res['plan'])) {
                    $planned++;
                }
                $jLevel = ! empty($res['level']) && isset($levels[$res['level']]) ? $res['level'] : null;
                if ($jLevel !== null) {
                    $levels[$jLevel]++;
                }
                $jw = $wByJob[$jid] ?? ['total' => 0, 'done' => 0];
                $jobsSummary[] = [
                    'id' => $jid,
                    'factory' => $j['factory'],
                    'department' => $j['department'],
                    'name' => $j['name'],
                    'site' => $j['site'],
                    'state' => $j['state'],
                    'level' => $jLevel,
                    'required' => $reqSample,
                    'workersCount' => $jw['total'],
                    'doneSurveys' => $jw['done'],
                ];
            }
            $ws = $wByProj[$pid] ?? ['total' => 0, 'done' => 0, 'b_done' => 0, 'c_done' => 0];
            $wTotal = (int) $ws['total'];
            $wDone = (int) $ws['done'];
            $bDone = (int) $ws['b_done'];
            $cDone = (int) $ws['c_done'];
            $mCount = $mByProj[$pid] ?? 0;
            $jCount = count($pJobs);

            if ($jCount === 0) {
                $progress = 0;
            } elseif ($approved === $jCount) {
                $progress = 100;
            } else {
                $surveyScore = $wTotal > 0 ? ($wDone / $wTotal) * 40 : 0;
                $aScore = $mCount > 0 ? 20 : 0;
                $setupScore = 15;
                $classScore = ($classified / $jCount) * 15 + ($approved / $jCount) * 10;
                $progress = (int) min(99, round($setupScore + $surveyScore + $aScore + $classScore));
            }

            $p['meta'] = $meta;
            $p['factories'] = array_keys($factories);
            $p['jobsCount'] = $jCount;
            $p['plannedJobs'] = $planned;
            $p['approvedJobs'] = $approved;
            $p['classifiedJobs'] = $classified;
            $p['populationTotal'] = $population;
            $p['requiredTotal'] = $required;
            $p['workersCount'] = $wTotal;
            $p['doneSurveys'] = $wDone;
            $p['bCount'] = $bDone;
            $p['cCount'] = $cDone;
            $p['measuresCount'] = $mCount;
            $p['levels'] = $levels;
            $p['progress'] = $progress;
            $p['jobsSummary'] = $jobsSummary;
        }

        return $projects;
    }

    public function position(int $job, string $name): int
    {
        $positions = $this->db->table('occ_positions');
        $match = compact('job', 'name');

        return $positions->where($match)->value('id') ?? $positions->insertGetId($match);
    }

    public function grant(int $project, int $userId, string $role): void
    {
        $this->db->table('occ_members')->updateOrInsert(['project' => $project, 'user_id' => $userId], compact('role'));
    }

    public function surveys(int $job, ?int $worker = null): array
    {
        $rows = $this->rows('SELECT w.*,s.revision,s.done,s.modified,s.author,u.username,s.payload FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id LEFT JOIN plld_users u ON u.id=s.author WHERE w.job=?'.($worker ? ' AND w.id=?' : '').' ORDER BY w.id', $worker ? [$job, $worker] : [$job]);
        foreach ($rows as &$row) {
            $row['payload'] = unpackOcc($row['payload']);
        }

        return $rows;
    }

    // Keep full answers off roster pages. Only the selected sources are needed for scoring.
    /** Read each batch once, including evidence for the release and reconciliation screens. */
    public function reviewJobs(int $project): \Generator
    {
        $after = 0;
        do {
            $jobs = $this->rows('SELECT * FROM occ_jobs WHERE project=? AND id>? ORDER BY id LIMIT 40', [$project, $after]);
            if (! $jobs) {
                return;
            }
            $shiftJobs = [];
            $neededWorkers = [];
            foreach ($jobs as &$job) {
                $job['rules'] = unpackOcc($job['rules']);
                $job['result'] = unpackOcc($job['result']);
                if ($job['state'] === 'approved') {
                    continue;
                }
                $plan = $job['result']['plan'] ?? [];
                if (array_filter($plan, static fn (array $row): bool => ($row['code'] ?? '') === '12.1' && ($row['pulseMode'] ?? '') === 'shift')) {
                    $shiftJobs[] = (int) $job['id'];
                } else {
                    foreach ($plan as $row) {
                        $wid = isset($row['worker']) && is_numeric($row['worker']) ? (int) $row['worker'] : 0;
                        if ($wid > 0) {
                            $neededWorkers[$wid] = $wid;
                        }
                    }
                }
            }
            unset($job);
            $neededWorkers = array_values($neededWorkers);

            $conditions = [];
            $payloadArgs = [];
            if ($shiftJobs !== []) {
                $inShift = implode(',', array_fill(0, count($shiftJobs), '?'));
                $conditions[] = "w.job IN ($inShift)";
                array_push($payloadArgs, ...$shiftJobs);
            }
            if ($neededWorkers !== []) {
                $inWorkers = implode(',', array_fill(0, count($neededWorkers), '?'));
                $conditions[] = "w.id IN ($inWorkers)";
                array_push($payloadArgs, ...$neededWorkers);
            }
            $payloadSelect = $conditions !== []
                ? 'CASE WHEN '.implode(' OR ', $conditions).' THEN s.payload END AS payload'
                : 'NULL AS payload';

            $ids = array_column($jobs, 'id');
            $in = implode(',', array_fill(0, count($ids), '?'));
            $batch = [];
            foreach ($this->rows("SELECT w.*,s.revision,s.done,s.modified,s.author,s.missing,CASE WHEN s.payload LIKE '%\"sourceMode\":\"summary\"%' THEN 1 ELSE 0 END AS is_summary,$payloadSelect FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id WHERE w.job IN ($in) ORDER BY w.id", [...$payloadArgs, ...$ids]) as $w) {
                $w['missing'] = unpackOcc($w['missing']);
                if (isset($w['payload'])) {
                    $w['payload'] = unpackOcc($w['payload']);
                } else {
                    unset($w['payload']);
                }
                $w['isSummary'] = ! empty($w['is_summary']) || (($w['payload']['sourceMode'] ?? '') === 'summary');
                unset($w['is_summary']);
                if (! $w['author']) {
                    $w['missing'] = ['Chưa nhập phiếu'];
                }
                $batch[$w['job']]['workers'][] = $w;
            }
            foreach ($this->rows("SELECT m.*,p.name positionName FROM occ_measures m JOIN occ_positions p ON p.id=m.position_id WHERE m.job IN ($in) ORDER BY m.id", $ids) as $m) {
                $m['payload'] = unpackOcc($m['payload']);
                $batch[$m['job']]['measures'][] = $m;
            }
            foreach ($this->rows("SELECT e.*,p.name positionName FROM occ_exposures e JOIN occ_positions p ON p.id=e.position_id WHERE e.job IN ($in) ORDER BY e.worker,p.name", $ids) as $e) {
                $batch[$e['job']]['exposures'][] = $e;
            }
            $keys = [];
            foreach ($ids as $id) {
                foreach (['occ_expert:job:', 'occ_reference:job:', 'occ_report:'] as $prefix) {
                    $keys[] = $prefix.$id;
                }
            }
            $settings = $this->db->table('plld_settings')->whereIn('id', $keys)->pluck('payload', 'id');
            foreach ($jobs as $row) {
                $after = (int) $row['id'];
                $content = ($batch[$after] ?? []) + ['workers' => [], 'measures' => [], 'exposures' => []];
                yield [$row, $content, $this->decodeSetting($settings->get('occ_expert:job:'.$after)) ?? [],
                    $this->decodeSetting($settings->get('occ_reference:job:'.$after)),
                    $this->decodeSetting($settings->get('occ_report:'.$after))];
            }
        } while (count($jobs) === 40);
    }

    public function completedSurveys(int $job, array $workers): \Generator
    {
        $missing = false;
        foreach ($workers as $worker) {
            if (! $worker['done']) {
                continue;
            }
            if (isset($worker['payload'])) {
                yield $worker;
            } else {
                $missing = true;
            }
        }
        if (! $missing) {
            return;
        }
        $loaded = array_column(array_filter($workers, fn ($worker) => isset($worker['payload'])), 'id');
        $rows = $this->db->table('occ_workers as w')->join('occ_surveys as s', 's.worker', '=', 'w.id')
            ->whereNotIn('w.id', $loaded)
            ->where('w.job', $job)->where('s.done', true)->select('w.minutes', 's.payload')->cursor();
        foreach ($rows as $row) {
            yield ['minutes' => (int) $row->minutes, 'payload' => unpackOcc($row->payload)];
        }
    }

    public function content(int $job, array $plan): array
    {
        $needed = array_unique(array_map('intval', array_column($plan, 'worker')));
        $answers = '';
        if (array_filter($plan, fn ($row) => ($row['code'] ?? '') === '12.1' && ($row['pulseMode'] ?? '') === 'shift')) {
            $answers = ',s.payload';
            $needed = [];
        } elseif ($needed) {
            $in = implode(',', array_fill(0, count($needed), '?'));
            $answers = ",CASE WHEN w.id IN ($in) THEN s.payload END AS payload";
        }
        $workers = $this->rows("SELECT w.*,s.revision,s.done,s.modified,s.author,u.username,s.missing$answers FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id LEFT JOIN plld_users u ON u.id=s.author WHERE w.job=? ORDER BY w.id", [...$needed, $job]);
        foreach ($workers as &$worker) {
            $worker['missing'] = unpackOcc($worker['missing']);
            if (isset($worker['payload'])) {
                $worker['payload'] = unpackOcc($worker['payload']);
            } else {
                unset($worker['payload']);
            }
        }
        $measures = $this->rows('SELECT m.*,p.name positionName FROM occ_measures m JOIN occ_positions p ON p.id=m.position_id WHERE m.job=? ORDER BY m.id', [$job]);
        foreach ($measures as &$m) {
            $m['payload'] = unpackOcc($m['payload']);
        }
        $exposures = $this->rows('SELECT e.*,p.name positionName FROM occ_exposures e JOIN occ_positions p ON p.id=e.position_id WHERE e.job=? ORDER BY e.worker,p.name', [$job]);

        return compact('workers', 'measures', 'exposures');
    }

    public function home(int $project, bool $manager): array
    {
        $jobs = $this->rows('SELECT id,factory,department,name,site,population,margin,basis,description,characteristics,state,revision,result FROM occ_jobs WHERE project=? ORDER BY id', [$project]);
        foreach ($jobs as &$j) {
            $x = unpackOcc($j['result']);
            $j['level'] = $x['level'] ?? null;
            $j['mean'] = $x['mean'] ?? null;
            $j['sum'] = $x['sum'] ?? null;
            $j['counted'] = $x['counted'] ?? (isset($x['lines']) ? count(array_filter($x['lines'], fn ($line) => empty($line['excluded']))) : null);
            $j['ready'] = isset($x['level']) || ! empty($x['ready']);
            $j['planCount'] = count(array_unique(array_map('intval', array_column($x['plan'] ?? [], 'code'))));
            $j['required'] = sampleSize($j['population'], (float) $j['margin']);
            unset($j['result']);
        }
        $workers = $this->rows('SELECT w.id,w.job,s.done,u.username,s.b_count,s.c_count FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id LEFT JOIN plld_users u ON u.id=s.author WHERE w.project=? ORDER BY w.id', [$project]);
        $coverage = $this->rows('SELECT DISTINCT e.worker FROM occ_exposures e JOIN occ_workers w ON w.id=e.worker JOIN occ_measures m ON m.position_id=e.position_id AND m.shift=w.shift WHERE w.project=?'.($this->db->getDriverName() === 'mysql' ? ' AND BINARY m.shift=BINARY w.shift' : ''), [$project]);
        $linked = array_fill_keys(array_column($coverage, 'worker'), true);
        foreach ($workers as &$w) {
            $w['linked'] = isset($linked[$w['id']]);
        }
        $members = $manager ? $this->rows('SELECT m.user_id,m.role,u.username,u.full_name FROM occ_members m JOIN plld_users u ON u.id=m.user_id WHERE m.project=?', [$project]) : [];
        $meta = $this->projectMeta($project);
        $devices = $this->sharedDevices();

        return compact('jobs', 'workers', 'members', 'meta', 'devices') + ['standards' => EnvironmentStandards::catalog($this)];
    }
}
