<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Domain\Occupation\ProjectService;

use function App\Domain\Occupation\unpackOcc;

use App\Models\User;
use Database\Seeders\SampleProjectSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class SampleProjectSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_sample_project_seeder_is_idempotent_and_passes_quality_checks(): void
    {
        $admin = User::query()->create([
            'username' => 'admin.sample',
            'full_name' => 'Quản trị viên',
            'role' => 'admin',
            'is_active' => true,
            'password_hash' => Hash::make('AdminPass@2026!'),
        ]);

        $this->seed(SampleProjectSeeder::class);
        // Running a second time must be idempotent
        $this->seed(SampleProjectSeeder::class);

        $projects = DB::table('occ_projects')
            ->where('company', 'Công ty TNHH Sản xuất Cơ khí & Điện tử An Phát')
            ->where('name', 'Phân loại lao động – Năm 2026')
            ->get();
        $this->assertCount(1, $projects);
        $project = $projects->first();
        $this->assertNotNull($project);

        $jobs = DB::table('occ_jobs')
            ->where('project', $project->id)
            ->orderBy('id')
            ->get();
        $this->assertCount(6, $jobs);

        $workerTotal = DB::table('occ_workers')->where('project', $project->id)->count();
        $this->assertSame(1500, $workerTotal);

        // Verify integer 15.2 end value and 21.6 observedMinutes in completed survey payloads
        foreach ($jobs as $job) {
            $sampleSurvey = DB::table('occ_surveys as s')
                ->join('occ_workers as w', 'w.id', '=', 's.worker')
                ->where('w.job', $job->id)
                ->where('s.done', 1)
                ->orderBy('w.id')
                ->value('s.payload');
            $this->assertIsString($sampleSurvey);
            $form = unpackOcc($sampleSurvey);

            $this->assertIsInt($form['answers']['15.2']['end'] ?? null, "Job {$job->name}: 15.2 end must be integer");
            $this->assertArrayHasKey('observedMinutes', $form['answers']['21.6'] ?? [], "Job {$job->name}: 21.6 must have observedMinutes");
            $this->assertGreaterThan(120, (float) $form['answers']['21.6']['observedMinutes']);
        }

        // Verify ProjectQuality across all 6 jobs
        $service = new ProjectService(DB::connection());
        $quality = $service->execute($admin, [
            'op' => 'projectQuality',
            'project' => (int) $project->id,
        ]);

        $this->assertSame(6, $quality['counts']['total']);
        $this->assertSame(3, $quality['counts']['approved']);
        $this->assertSame(1, $quality['counts']['confirmed']);
        $this->assertSame(1, $quality['counts']['calculated']);
        $this->assertSame(1, $quality['counts']['draft']);
        $this->assertSame(1, $quality['counts']['withErrors']);
        $this->assertSame(0, $quality['counts']['pendingExpertGap']);
        $this->assertSame(0, $quality['counts']['duplicateFactor']);

        foreach ($quality['reconciliation'] as $row) {
            if (in_array($row['state'], ['approved', 'confirmed', 'calculated'], true)) {
                $this->assertSame(0, $row['errorCount'], "Unexpected errors on {$row['name']}");
                $this->assertNotNull($row['level'], "Missing level on {$row['name']}");
            }
        }
    }
}
