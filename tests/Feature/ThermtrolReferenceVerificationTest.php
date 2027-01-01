<?php

declare(strict_types=1);

namespace Tests\Feature;

use function App\Domain\Occupation\inspectJob;

use App\Domain\Occupation\OccRepository;
use App\Domain\Occupation\ProjectService;

use function App\Domain\Occupation\unpackOcc;

use App\Models\User;
use Database\Seeders\ThermtrolProjectSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ThermtrolReferenceVerificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_thermtrol_seeder_imports_and_verifies_all_179_sheets(): void
    {
        $admin = User::query()->create([
            'username' => 'admin.tt',
            'full_name' => 'Quản trị viên',
            'role' => 'admin',
            'is_active' => true,
            'password_hash' => Hash::make('AdminPass@2026!'),
        ]);

        $this->seed(ThermtrolProjectSeeder::class);
        // Running a second time must be idempotent
        $this->seed(ThermtrolProjectSeeder::class);

        $raw = file_get_contents(database_path('seeders/data/thermtrol_2026.json'));
        $this->assertIsString($raw);
        /** @var array{project: array<string, mixed>, sheets: list<array<string, mixed>>} $dataset */
        $dataset = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);

        $projects = DB::table('occ_projects')
            ->where('company', $dataset['project']['company'])
            ->get();
        $this->assertCount(1, $projects);
        $project = $projects->first();
        $this->assertNotNull($project);

        $jobs = DB::table('occ_jobs')
            ->where('project', $project->id)
            ->orderBy('id')
            ->get();
        $this->assertCount(179, $jobs);

        $repo = new OccRepository(DB::connection(), (int) $admin->getKey());
        $calculated = 0;
        $exactTotalMatch = 0;
        $exactLineByLineMatch = 0;
        $lineMismatches = [];
        $expertGap = 0;
        $duplicateFactorBlocked = 0;

        foreach ($dataset['sheets'] as $idx => $sheet) {
            $stt = (int) $sheet['stt'];
            $job = $jobs[$idx];
            $result = unpackOcc($job->result);
            $expected = $sheet['expected'];

            // Verify data provenance: summary mode without fabricated 3-point duplicates or default humidity/wind
            $measures = DB::table('occ_measures')->where('job', $job->id)->get();
            foreach ($measures as $m) {
                $payload = unpackOcc($m->payload);
                $this->assertSame('summary', $payload['sourceMode'] ?? null, "Measure on sheet #{$stt} must use summary sourceMode");
                $this->assertSame('summary', $payload['pick'] ?? null);
                $this->assertCount(1, $payload['values'] ?? [], "Summary measure on sheet #{$stt} must store 1 value, not 3 duplicates");
                $this->assertSame([], $payload['times'] ?? [], "Summary measure on sheet #{$stt} must not fabricate observation timestamps");
                $this->assertArrayNotHasKey('humidity', $payload, "Sheet #{$stt} must not fabricate humidity");
                $this->assertArrayNotHasKey('wind', $payload, "Sheet #{$stt} must not fabricate wind");
            }

            // Verify sheet #97 Vietnamese thousands separator 1.117,4 ms -> 1117.4
            if ($stt === 97) {
                $this->assertSame(1117.4, $sheet['answers']['14.2']['value']);
            }

            if ($job->state === 'calculated') {
                $calculated++;
                $this->assertSame([], $result['errors'] ?? []);
                if (
                    $result['sum'] === $expected['sum']
                    && $result['counted'] === $expected['n']
                    && $result['level'] === $expected['level']
                ) {
                    $exactTotalMatch++;
                }

                // Line-by-line verification of every starred indicator (catches compensating errors like sheet #162)
                $expectedByCode = [];
                foreach ($expected['rows'] ?? [] as $row) {
                    if (! empty($row['star'])) {
                        $expectedByCode[(string) $row['code']] = (int) $row['final'];
                    }
                }
                $sheetDiffs = [];
                foreach ($result['lines'] as $line) {
                    $code = (string) $line['code'];
                    $expectedScore = $expectedByCode[$code] ?? null;
                    if ($expectedScore !== (int) $line['score']) {
                        $sheetDiffs[$code] = [
                            'word' => $expectedScore,
                            'engine' => (int) $line['score'],
                        ];
                    }
                }
                if ($sheetDiffs === []) {
                    $exactLineByLineMatch++;
                } else {
                    $lineMismatches[$stt] = $sheetDiffs;
                }
            } else {
                $this->assertSame('draft', $job->state);
                $jobRow = $repo->one('SELECT * FROM occ_jobs WHERE id=?', [(int) $job->id]);
                $jobRow['rules'] = unpackOcc($jobRow['rules']);
                $content = $repo->content((int) $job->id, $result['plan']);
                $calc = inspectJob($jobRow, $content['workers'], $content['measures'], $content['exposures'], $result['plan']);

                if (! empty($calc['issues'])) {
                    $expertGap++;
                    $this->assertSame('12.1', $calc['issues'][0]['code']);
                } else {
                    $duplicateFactorBlocked++;
                    $this->assertStringContainsString('Đã có chỉ tiêu chính của yếu tố', implode(' | ', $calc['errors']));
                }
            }
        }

        // Verify no seeded staff user has the legacy hardcoded password
        $seededStaff = User::query()->whereIn('username', ['duc.tm', 'huong.lt', 'bao.pq', 'ha.nt', 'tuan.nm'])->get();
        $this->assertCount(5, $seededStaff);
        foreach ($seededStaff as $staff) {
            $this->assertFalse(Hash::check('BaoChau@2026!', $staff->password_hash), "Seeded user {$staff->username} must not use hardcoded password");
        }

        $this->assertSame(159, $calculated);
        $this->assertSame(155, $exactTotalMatch);
        $this->assertSame(154, $exactLineByLineMatch);
        $this->assertSame([
            122 => ['12.1' => ['word' => 5, 'engine' => 6]],
            155 => ['14.1' => ['word' => 3, 'engine' => 1]],
            158 => ['15.2' => ['word' => 4, 'engine' => 1]],
            162 => [
                '12.1' => ['word' => 5, 'engine' => 4],
                '14.2' => ['word' => 3, 'engine' => 4],
            ],
            179 => ['14.1' => ['word' => 1, 'engine' => 4]],
        ], $lineMismatches);
        $this->assertSame(8, $expertGap);
        $this->assertSame(12, $duplicateFactorBlocked);

        // Verify ProjectQuality pre-export gate, occupation grouping, and reconciliation
        $service = new ProjectService(DB::connection());
        DB::enableQueryLog();
        $quality = $service->execute($admin, [
            'op' => 'projectQuality',
            'project' => (int) $project->id,
        ]);

        $queries = count(DB::getQueryLog());
        DB::disableQueryLog();
        $this->assertLessThan(40, $queries);
        $this->assertSame(5, $quality['counts']['referenceMismatch']);
        $this->assertSame(179, $quality['counts']['blocked']);
        $this->assertSame(['12.1', '14.2'], array_column($quality['reconciliation'][161]['differences'], 'code'));
        $this->assertSame(19, $quality['reconciliation'][161]['reference']['sum']);
        $this->assertSame(['summary'], array_values(array_unique(array_column($quality['reconciliation'][0]['lines'], 'sourceMode'))));
        $this->assertFalse($quality['readyForRelease']);
        $this->assertSame(179, $quality['counts']['total']);
        $this->assertSame(159, $quality['counts']['calculated']);
        $this->assertSame(20, $quality['counts']['draft']);
        $this->assertSame(8, $quality['counts']['pendingExpertGap']);
        $this->assertSame(12, $quality['counts']['duplicateFactor']);
        $this->assertSame(179, $quality['counts']['summaryProvenanceJobs']);
        $this->assertSame(179, $quality['counts']['singleWorkerJobs']);
        $this->assertCount(18, $quality['occupationGroups']);
        $this->assertCount(179, $quality['reconciliation']);
        $this->assertSame([], $quality['expertAuditLog']);

        $copy = $service->execute($admin, ['op' => 'clone', 'source' => $project->id, 'name' => 'Thermtrol - kỳ mới']);
        $this->assertSame(179, $copy['jobsCopied']);
        $this->assertCount(12, $copy['conflicts']);

        $base = ['project' => $project->id, 'job' => $jobs[0]->id];
        $open = fn () => $service->execute($admin, $base + ['op' => 'open']);
        $measure = $open()['measures'][0];
        $row = $measure['payload'];
        $row['basis'] = 'Biên bản bổ sung nguồn Thermtrol';
        $service->execute($admin, $base + [
            'op' => 'editMeasure', 'revision' => $jobs[0]->revision, 'id' => $measure['id'], 'row' => $row,
        ]);
        $after = $open();
        $this->assertSame([], $after['check']['errors']);
        $this->assertSame('summary', $after['measures'][0]['payload']['sourceMode']);
        $this->assertSame($row['surveyDates'], $after['measures'][0]['payload']['surveyDates']);
        $this->assertSame([], $after['measures'][0]['payload']['times']);
        $survey = $service->execute($admin, $base + ['op' => 'survey', 'worker' => $after['workers'][0]['id']])['worker'];
        $form = $survey['payload'];
        unset($form['surveyDates']);
        $this->expectException(\DomainException::class);
        $service->execute($admin, $base + [
            'op' => 'save', 'worker' => $survey['id'], 'revision' => $survey['revision'], 'form' => $form, 'done' => true,
        ]);
    }
}
