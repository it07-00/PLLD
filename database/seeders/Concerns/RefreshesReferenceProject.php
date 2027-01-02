<?php

declare(strict_types=1);

namespace Database\Seeders\Concerns;

use function App\Domain\Occupation\inspectJob;
use function App\Domain\Occupation\inspectSurvey;
use function App\Domain\Occupation\measureResult;

use App\Domain\Occupation\OccRepository;

use function App\Domain\Occupation\packOcc;

use App\Domain\Occupation\ReferenceSheet;

use function App\Domain\Occupation\unpackOcc;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use RuntimeException;

trait RefreshesReferenceProject
{
    private function withSourceEvidence(array $sheets, string $filename): array
    {
        $data = json_decode((string) file_get_contents(substr($filename, 0, -5).'.evidence.json'), true, 512, JSON_THROW_ON_ERROR);
        foreach ($sheets as &$sheet) {
            $sheet['evidence'] = $data[$sheet['stt']] ?? throw new RuntimeException('Thiếu dữ liệu đối chiếu phiếu gốc.');
        }

        return $sheets;
    }

    /**
     * Refresh an already-seeded reference project if it contains legacy data
     * (missing occ_reference snapshot or non-summary measures/surveys), while
     * keeping confirmed/approved jobs strictly immutable.
     *
     * @param  array{project: array<string, mixed>, sheets: list<array<string, mixed>>}  $dataset
     * @param  callable(array<string, array<string, mixed>>, array<string, array<string, mixed>>, string): array<string, mixed>  $buildSurveyForm
     * @param  callable(array<string, array<string, mixed>>, array<string, mixed>, int, array<string, list<int>>): list<array<string, mixed>>  $buildPlan
     */
    private function refreshExistingReferenceProject(
        int $projectId,
        array $dataset,
        string $shiftName,
        int $shiftMinutes,
        string $exposureBasis,
        callable $buildSurveyForm,
        callable $buildPlan
    ): void {
        $db = DB::connection();
        $jobs = $db->select('SELECT * FROM occ_jobs WHERE project=? ORDER BY id', [$projectId]);
        if ($jobs === []) {
            return;
        }

        $jobIds = array_map(static fn (object $j): int => (int) $j->id, $jobs);
        $refKeys = array_map(static fn (int $id): string => 'occ_reference:job:'.$id, $jobIds);
        $existingRefs = $db->table('plld_settings')->whereIn('id', $refKeys)->pluck('payload', 'id');

        $inClause = implode(',', array_fill(0, count($jobIds), '?'));
        $legacyMeasuresByJob = [];
        foreach ($db->select("SELECT job, payload FROM occ_measures WHERE job IN ($inClause)", $jobIds) as $m) {
            $p = unpackOcc((string) $m->payload);
            if (($p['sourceMode'] ?? '') !== 'summary' || ($p['times'] ?? null) !== [] || count($p['values'] ?? []) !== 1) {
                $legacyMeasuresByJob[(int) $m->job] = true;
            }
        }
        $legacySurveysByJob = [];
        foreach ($db->select("SELECT w.job, s.payload FROM occ_workers w JOIN occ_surveys s ON s.worker=w.id WHERE w.job IN ($inClause)", $jobIds) as $s) {
            $p = unpackOcc((string) $s->payload);
            if (($p['sourceMode'] ?? '') !== 'summary' || ($p['times'] ?? null) !== [] || empty($p['surveyDates'])) {
                $legacySurveysByJob[(int) $s->job] = true;
            }
        }

        $needsWork = false;
        foreach ($jobs as $j) {
            $jid = (int) $j->id;
            $missingRef = ! $existingRefs->has('occ_reference:job:'.$jid);
            $unlockedLegacy = ! in_array((string) $j->state, ['confirmed', 'approved'], true)
                && ($missingRef || isset($legacyMeasuresByJob[$jid]) || isset($legacySurveysByJob[$jid]));
            $missingEvidence = ! $missingRef && ! isset(unpackOcc($existingRefs->get('occ_reference:job:'.$jid))['evidence']);
            if ($missingRef || $unlockedLegacy || ($missingEvidence && ! in_array($j->state, ['approved', 'confirmed'], true))) {
                $needsWork = true;
                break;
            }
        }

        if (! $needsWork) {
            $this->command?->info("Dự án tham chiếu (#{$projectId}) đã đạt chuẩn nguồn mới nhất. Bỏ qua để tránh ghi thừa.");

            return;
        }

        $admin = User::where('role', 'admin')->where('is_active', 1)->first();
        if (! $admin) {
            throw new RuntimeException('Chưa có tài khoản admin đang hoạt động để cập nhật dự án tham chiếu.');
        }

        $sheetsByStt = [];
        foreach ($dataset['sheets'] as $sheet) {
            $sheetsByStt[(int) $sheet['stt']] = $sheet;
        }

        $proj = $dataset['project'];
        $surveyDates = (string) $proj['survey_dates'];
        $baseDate = (string) ($proj['meta']['startDate'] ?? '2026-11-06');

        DB::transaction(function () use (
            $db,
            $admin,
            $projectId,
            $jobs,
            $existingRefs,
            $legacyMeasuresByJob,
            $legacySurveysByJob,
            $sheetsByStt,
            $surveyDates,
            $baseDate,
            $shiftName,
            $shiftMinutes,
            $exposureBasis,
            $buildSurveyForm,
            $buildPlan
        ): void {
            $repo = new OccRepository($db, (int) $admin->getKey());
            $nowUtc = now('UTC')->format('Y-m-d H:i:s');
            $refreshed = 0;
            $preservedLocked = 0;

            foreach ($jobs as $j) {
                $jid = (int) $j->id;
                $stt = $this->extractSheetStt((string) $j->site, (string) $j->basis);
                if ($stt === null || ! isset($sheetsByStt[$stt])) {
                    continue;
                }
                $sheet = $sheetsByStt[$stt];
                $missingRef = ! $existingRefs->has('occ_reference:job:'.$jid);

                // Strictly preserve confirmed and approved jobs (ADR-0002).
                if (in_array((string) $j->state, ['confirmed', 'approved'], true)) {
                    if ($missingRef) {
                        $repo->saveSetting('occ_reference:job:'.$jid, ReferenceSheet::snapshot($sheet));
                    }
                    $preservedLocked++;

                    continue;
                }

                if (! $missingRef && ! isset($legacyMeasuresByJob[$jid]) && ! isset($legacySurveysByJob[$jid])) {
                    $key = 'occ_reference:job:'.$jid;
                    $original = unpackOcc($existingRefs->get($key));
                    if (! isset($original['evidence']) && ($original['sheet'] ?? null) === $sheet['stt']
                        && ($original['rows'] ?? null) === ReferenceSheet::snapshot($sheet)['rows']) {
                        $repo->saveSetting($key, $original + ['evidence' => $sheet['evidence']]);
                    }

                    continue;
                }

                $rules = unpackOcc((string) $j->rules);
                $bTotal = count(array_filter($rules, static fn (array $r): bool => $r['group'] === 'B'));
                $cTotal = count(array_filter($rules, static fn (array $r): bool => $r['group'] === 'C'));

                $repo->saveSetting('occ_reference:job:'.$jid, ReferenceSheet::snapshot($sheet));
                $posId = $repo->position($jid, (string) $sheet['area']);

                $db->statement('DELETE FROM occ_measures WHERE job=?', [$jid]);
                /** @var array<string, list<int>> $measureIdsByCode */
                $measureIdsByCode = [];
                foreach ($sheet['measures'] as $mData) {
                    $code = (string) $mData['code'];
                    $seq = count($measureIdsByCode[$code] ?? []);
                    $measuredAt = sprintf('%s 00:00:%02d', $baseDate, $seq);
                    $val = $mData['value'];
                    $payload = [
                        'code' => $code,
                        'position' => $sheet['area'],
                        'shift' => $shiftName,
                        'sourceMode' => 'summary',
                        'surveyDates' => $surveyDates,
                        'times' => [],
                        'values' => [$val],
                        'pick' => 'summary',
                        'readingMode' => $mData['readingMode'],
                        'basis' => $mData['basis'],
                    ];
                    foreach (['humidity', 'wind', 'readingUnit', 'standardLimit', 'standardRef'] as $opt) {
                        if (isset($mData[$opt])) {
                            $payload[$opt] = $mData[$opt];
                        }
                    }

                    measureResult($rules[$code], $payload, true);
                    $mid = $repo->insert(
                        'INSERT INTO occ_measures(job,position_id,shift,code,measured,payload) VALUES(?,?,?,?,?,?)',
                        [$jid, $posId, $shiftName, $code, $measuredAt, packOcc($payload)]
                    );
                    $measureIdsByCode[$code][] = $mid;
                }

                $workerRow = $db->selectOne('SELECT id FROM occ_workers WHERE job=? ORDER BY id LIMIT 1', [$jid]);
                if ($workerRow) {
                    $workerId = (int) $workerRow->id;
                    $db->statement(
                        'UPDATE occ_workers SET code=?, name=?, shift=?, minutes=? WHERE id=?',
                        [$sheet['workerCode'], $sheet['worker'], $shiftName, $shiftMinutes, $workerId]
                    );
                } else {
                    $workerId = $repo->insert(
                        'INSERT INTO occ_workers(project,job,code,name,shift,minutes) VALUES(?,?,?,?,?,?)',
                        [$projectId, $jid, $sheet['workerCode'], $sheet['worker'], $shiftName, $shiftMinutes]
                    );
                }

                $form = $buildSurveyForm($rules, $sheet['answers'], $surveyDates);
                $insp = inspectSurvey($rules, $form, $shiftMinutes);
                if (! empty($insp['errors'])) {
                    throw new RuntimeException("Lỗi kiểm tra khi làm mới phiếu #{$stt}: ".implode(' | ', $insp['errors']));
                }

                $hasSurvey = (bool) $db->scalar('SELECT 1 FROM occ_surveys WHERE worker=?', [$workerId]);
                if ($hasSurvey) {
                    $db->statement(
                        'UPDATE occ_surveys SET revision=revision+1, done=1, b_count=?, c_count=?, missing=?, payload=?, modified=? WHERE worker=?',
                        [$bTotal, $cTotal, '[]', packOcc($form), $nowUtc, $workerId]
                    );
                } else {
                    $db->table('occ_surveys')->insert([
                        'worker' => $workerId,
                        'revision' => 1,
                        'done' => 1,
                        'b_count' => $bTotal,
                        'c_count' => $cTotal,
                        'missing' => '[]',
                        'payload' => packOcc($form),
                        'author' => (int) $admin->getKey(),
                        'modified' => $nowUtc,
                    ]);
                }

                $db->statement('DELETE FROM occ_exposures WHERE job=? AND worker=?', [$jid, $workerId]);
                $db->table('occ_exposures')->insert([
                    'job' => $jid,
                    'worker' => $workerId,
                    'position_id' => $posId,
                    'minutes' => $shiftMinutes,
                    'basis' => $exposureBasis,
                ]);

                $plan = $buildPlan($rules, $sheet, $workerId, $measureIdsByCode);
                $jobRow = $repo->one('SELECT * FROM occ_jobs WHERE id=?', [$jid]);
                $jobRow['rules'] = $rules;

                $content = $repo->content($jid, $plan);
                $expertState = $repo->setting('occ_expert:job:'.$jid) ?? [];
                $calc = inspectJob($jobRow, $content['workers'], $content['measures'], $content['exposures'], $plan, $expertState);

                $nextState = empty($calc['errors']) ? 'calculated' : 'draft';
                $nextResult = empty($calc['errors']) ? $calc : ['plan' => $plan, 'ready' => false];

                $db->statement(
                    'UPDATE occ_jobs SET description=?, characteristics=?, state=?, result=?, revision=revision+1 WHERE id=?',
                    [$sheet['description'], $sheet['characteristics'], $nextState, packOcc($nextResult), $jid]
                );
                $repo->log($projectId, $jid, 'refreshReference', ['stt' => $stt, 'state' => $nextState]);
                $refreshed++;
            }

            $this->command?->info(sprintf(
                'Đã cập nhật dự án tham chiếu (#%d): làm mới %d hồ sơ chưa khóa, giữ nguyên %d hồ sơ đã xác nhận/phê duyệt.',
                $projectId,
                $refreshed,
                $preservedLocked
            ));
        });
    }

    private function extractSheetStt(string $site, string $basis): ?int
    {
        if (preg_match('/^Phiếu\s+0*(\d+)\b/u', $site, $m)) {
            return (int) $m[1];
        }
        if (preg_match('/Phiếu khảo sát số\s+0*(\d+)\b/u', $basis, $m)) {
            return (int) $m[1];
        }

        return null;
    }
}
