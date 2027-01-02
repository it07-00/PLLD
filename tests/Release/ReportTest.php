<?php

declare(strict_types=1);

namespace Tests\Release;

use App\Domain\Occupation\ProjectService;
use App\Models\User;
use Database\Seeders\KimThanhProjectSeeder;
use Database\Seeders\ThermtrolProjectSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\Process\Process;
use Tests\TestCase;

class ReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_reference_reports_render_from_live_service_payloads(): void
    {
        $admin = User::create([
            'username' => 'qa.release', 'role' => 'admin', 'is_active' => true,
            'full_name' => 'QA', 'password_hash' => Hash::make(bin2hex(random_bytes(24))),
        ]);
        $service = new ProjectService(DB::connection());
        foreach ([KimThanhProjectSeeder::class => 51, ThermtrolProjectSeeder::class => 179] as $seeder => $total) {
            $this->seed($seeder);
            $params = ['op' => 'projectReport', 'project' => DB::table('occ_projects')->max('id')];
            $snapshot = $service->execute($admin, $params);
            $quality = $service->execute($admin, ['op' => 'projectQuality'] + $params);
            $reviews = ['expert' => [], 'duplicate' => [], 'different' => []];
            $byKind = [];
            foreach ($quality['reconciliation'] as $index => $row) {
                $this->assertSame($index + 1, $row['reference']['sheet']);
                $this->assertArrayHasKey('evidence', $row['reference']);
                foreach ($row['findings'] as $finding) {
                    $byKind[$finding['kind']][] = $index + 1;
                }
                $this->assertSame($row['warnings'], $snapshot['jobs'][$index]['warnings']);
                if ($row['duplicateFactor']) {
                    $open = $service->execute($admin, ['op' => 'open', 'job' => $row['jobId']] + $params);
                    $factors = array_column($open['check']['suggestions'], 'factor');
                    $this->assertCount(count(array_unique($factors)), $factors);
                    if (in_array($index + 1, [71, 96, 100, 114, 115], true)) {
                        $this->assertSame([], $factors);
                    } else {
                        $this->assertContains($total === 51 ? 22 : 21, $factors);
                        $this->assertNotContains($index + 1 === 62 ? 23 : 15, $factors);
                    }
                }
                if ($row['unresolvedIssues']) {
                    $reviews['expert'][] = $index + 1;
                } elseif ($row['duplicateFactor']) {
                    $reviews['duplicate'][] = $index + 1;
                } elseif ($row['differences']) {
                    $reviews['different'][] = $index + 1;
                }
            }
            $this->assertSame($total === 51 ? [
                'description' => [8, 18, 19],
            ] : [
                'shift' => [...range(60, 118), ...range(122, 179)],
                'duration' => range(119, 124),
                'percent' => [127, 179],
                'description' => [141, 142, 162],
            ], $byKind);
            $this->assertSame($total === 51 ? 3 : 120, $quality['counts']['evidenceWarnings']);
            $this->assertSame($total === 51 ? [
                'expert' => [12, 22],
                'duplicate' => [39],
                'different' => [],
            ] : [
                'expert' => [32, 58, 69, 78, 81, 106, 107, 128],
                'duplicate' => [62, 71, 83, 88, 89, 95, 96, 97, 100, 102, 114, 115],
                'different' => [122, 155, 158, 162, 179],
            ], $reviews);
            $this->assertCount($total, $snapshot['jobs']);
            $this->assertFalse($snapshot['validation']['readyForRelease']);
            $this->assertEmpty($service->execute($admin, $params + ['approvedOnly' => true])['jobs']);
            $check = new Process(['node', 'tests/Release/render.mjs'], base_path());
            $check->setInput(json_encode($snapshot, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));
            $check->setTimeout(120)->mustRun();
            $this->assertSame((string) $total, trim($check->getOutput()));
        }
    }
}
