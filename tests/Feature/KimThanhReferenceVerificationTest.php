<?php

declare(strict_types=1);

namespace Tests\Feature;

use function App\Domain\Occupation\inspectJob;

use App\Domain\Occupation\OccRepository;

use function App\Domain\Occupation\unpackOcc;

use App\Models\User;
use Database\Seeders\KimThanhProjectSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class KimThanhReferenceVerificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_kim_thanh_seeder_matches_reference_report_for_all_51_sheets(): void
    {
        $admin = User::query()->create([
            'username' => 'admin.kt',
            'full_name' => 'Quản trị viên',
            'role' => 'admin',
            'is_active' => true,
            'password_hash' => Hash::make('AdminPass@2026!'),
        ]);

        $this->seed(KimThanhProjectSeeder::class);
        // Running a second time must be idempotent
        $this->seed(KimThanhProjectSeeder::class);

        $raw = file_get_contents(database_path('seeders/data/kim_thanh_2026.json'));
        $this->assertIsString($raw);
        /** @var array{project: array<string, mixed>, sheets: list<array<string, mixed>>} $dataset */
        $dataset = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);

        $projects = DB::table('occ_projects')
            ->where('company', $dataset['project']['company'])
            ->get();
        $this->assertCount(1, $projects);

        $project = $projects[0];
        $this->assertSame('Ông TRẦN TÍN THÂM', $project->company_rep);
        $this->assertSame('13/11/2026', $project->survey_dates);
        $this->assertSame('Ông NGUYỄN VĂN THÀNH', $project->agency_rep);

        $jobs = DB::table('occ_jobs')
            ->where('project', $project->id)
            ->orderBy('id')
            ->get();
        $this->assertCount(51, $jobs);

        $repo = new OccRepository(DB::connection(), (int) $admin->getKey());
        $expertGapSheets = [];

        foreach ($dataset['sheets'] as $idx => $sheet) {
            $job = $jobs[$idx];
            $stt = (int) $sheet['stt'];
            $result = unpackOcc($job->result);
            $expected = $sheet['report'];

            $this->assertSame($sheet['job'], $job->name, "Job name mismatch on sheet #{$stt}");
            $this->assertSame($sheet['area'], $job->department, "Area mismatch on sheet #{$stt}");

            if (in_array($stt, [12, 22], true)) {
                $this->assertSame('draft', $job->state, "Sheet #{$stt} with 12.1=85.5 must stay draft pending ExpertReview");
                $jobRow = $repo->one('SELECT * FROM occ_jobs WHERE id=?', [$job->id]);
                $jobRow['rules'] = unpackOcc($jobRow['rules']);
                $content = $repo->content((int) $job->id, $result['plan']);
                $check = inspectJob($jobRow, $content['workers'], $content['measures'], $content['exposures'], $result['plan']);

                $this->assertCount(1, $check['issues'], "Sheet #{$stt} should have 1 ExpertReview issue");
                $issue = $check['issues'][0];
                $this->assertSame('12.1', $issue['code']);
                $this->assertSame(85.5, $issue['value']);
                $this->assertSame('GAP', $issue['bandStatus']);
                $this->assertSame([3, 4], $issue['choices']);

                // Verify that if an expert approves the score used in the report, sum/n/mean/level match 100%
                $reportHeartScore = $stt === 12 ? 3 : 4;
                $mockExpert = [
                    'history' => [[
                        'key' => $issue['key'],
                        'scope' => 'case',
                        'status' => 'approved',
                        'score' => $reportHeartScore,
                        'by' => 'tuan.nm',
                        'at' => '2026-12-25T00:00:00+00:00',
                        'basis' => 'Đối chiếu báo cáo Kim Thành',
                        'note' => 'Kiểm thử đối chiếu',
                    ]],
                ];
                $resolved = inspectJob($jobRow, $content['workers'], $content['measures'], $content['exposures'], $result['plan'], $mockExpert);
                $this->assertEmpty($resolved['errors'], "Sheet #{$stt} should resolve cleanly after ExpertReview");
                $this->assertSame($expected['sum'], $resolved['sum'], "Resolved sum mismatch on sheet #{$stt}");
                $this->assertSame($expected['n'], $resolved['counted'], "Resolved n mismatch on sheet #{$stt}");
                $this->assertEqualsWithDelta($expected['mean'], round((float) $resolved['mean'], 2), 0.001, "Resolved mean mismatch on sheet #{$stt}");
                $this->assertSame($expected['grade'], $resolved['level'], "Resolved grade mismatch on sheet #{$stt}");
                $expertGapSheets[] = $stt;

                continue;
            }

            if ($stt === 39) {
                $this->assertSame('draft', $job->state, 'Sheet #39 selects both 15.1 and 15.2 (same factor 15) and must be blocked by engine');
                $jobRow = $repo->one('SELECT * FROM occ_jobs WHERE id=?', [$job->id]);
                $jobRow['rules'] = unpackOcc($jobRow['rules']);
                $content = $repo->content((int) $job->id, $result['plan']);
                $check = inspectJob($jobRow, $content['workers'], $content['measures'], $content['exposures'], $result['plan']);
                $errorText = implode(' | ', $check['errors']);
                $this->assertStringContainsString('Đã có chỉ tiêu chính của yếu tố 15', $errorText);
                $this->assertStringContainsString('Chọn ít nhất 6 yếu tố khác nhau', $errorText);

                continue;
            }

            $this->assertSame('calculated', $job->state, "Sheet #{$stt} should be calculated");
            $this->assertSame($expected['sum'], $result['sum'], "Sum mismatch on sheet #{$stt} ({$sheet['worker']})");
            $this->assertSame($expected['n'], $result['counted'], "Count n mismatch on sheet #{$stt} ({$sheet['worker']})");
            $this->assertEqualsWithDelta($expected['mean'], round((float) $result['mean'], 2), 0.001, "Mean mismatch on sheet #{$stt} ({$sheet['worker']})");
            $this->assertSame($expected['grade'], $result['level'], "Grade mismatch on sheet #{$stt} ({$sheet['worker']})");

            // Cross-check every starred indicator's score individually
            $expectedByCode = [];
            foreach ($expected['rows'] as $row) {
                if ($row['star']) {
                    $expectedByCode[$row['code']] = (int) $row['final'];
                }
            }
            foreach ($result['lines'] as $line) {
                $code = (string) $line['code'];
                $this->assertSame(
                    $expectedByCode[$code],
                    (int) $line['score'],
                    "Indicator {$code} score mismatch on sheet #{$stt} ({$sheet['worker']})"
                );
            }
        }

        $this->assertSame([12, 22], $expertGapSheets);
    }
}
