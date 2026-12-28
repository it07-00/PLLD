<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Filament\Resources\ListAudit;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Livewire\Livewire;
use Tests\TestCase;

final class SeniorStandardsTest extends TestCase
{
    use RefreshDatabase;

    private function createAdmin(): User
    {
        return User::query()->create([
            'username' => 'senior_admin',
            'full_name' => 'Quản trị hệ thống',
            'role' => 'admin',
            'is_active' => true,
            'password_hash' => 'Admin@Senior2026!',
        ]);
    }

    public function test_eloquent_strict_mode_is_active_in_non_production(): void
    {
        $this->assertTrue(Model::preventsLazyLoading());
        $this->assertTrue(Model::preventsSilentlyDiscardingAttributes());
        $this->assertTrue(Model::preventsAccessingMissingAttributes());
    }

    public function test_security_headers_and_request_correlation_id_are_applied(): void
    {
        $customRequestId = 'req-plld-2026-check01';

        $response = $this->withHeaders(['X-Request-Id' => $customRequestId])->get('/');

        $response->assertOk()
            ->assertHeader('X-Request-Id', $customRequestId)
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
            ->assertHeader('X-Permitted-Cross-Domain-Policies', 'none');

        $apiError = $this->withHeaders(['X-Request-Id' => $customRequestId])
            ->getJson('/api/v1/workspace');

        $apiError->assertUnauthorized()
            ->assertHeader('X-Request-Id', $customRequestId)
            ->assertJsonPath('ok', false)
            ->assertJsonPath('requestId', $customRequestId);
    }

    public function test_login_throttling_blocks_brute_force_attempts_after_eight_failures(): void
    {
        $admin = $this->createAdmin();

        for ($i = 0; $i < 8; $i++) {
            $this->postJson('/api/v1/login', [
                'username' => $admin->username,
                'password' => 'wrong-password',
            ])->assertUnauthorized();
        }

        $this->postJson('/api/v1/login', [
            'username' => $admin->username,
            'password' => 'Admin@Senior2026!',
        ])->assertStatus(429)
            ->assertJsonPath('ok', false);
    }

    public function test_filament_audit_list_eager_loads_relations_under_strict_mode(): void
    {
        $admin = $this->createAdmin();
        $token = $admin->issueToken();

        $projectId = $this->withToken($token)->postJson('/api/v1/occupation', [
            'op' => 'create',
            'company' => 'Công ty Kiểm thử Strict',
            'name' => 'Dự án Strict Eloquent 2026',
            'agency' => 'Môi Trường Bảo Châu',
        ])->assertOk()->json('id');

        $this->assertNotNull($projectId);
        $this->assertGreaterThan(0, DB::table('occ_audit')->count());

        $this->postJson('/dang-nhap', [
            'username' => $admin->username,
            'password' => 'Admin@Senior2026!',
        ])->assertOk();

        $this->get('/admin/audits')->assertOk();
        Livewire::actingAs($admin)->test(ListAudit::class)
            ->assertSee('Công ty Kiểm thử Strict')
            ->assertSee('senior_admin');
    }

    public function test_performance_indexes_are_registered_on_hot_business_tables(): void
    {
        $this->assertTrue(Schema::hasIndex('occ_members', 'occ_members_user_role_idx'));
        $this->assertTrue(Schema::hasIndex('occ_jobs', 'occ_jobs_project_state_idx'));
        $this->assertTrue(Schema::hasIndex('occ_workers', 'occ_workers_project_job_shift_idx'));
        $this->assertTrue(Schema::hasIndex('occ_surveys', 'occ_surveys_done_modified_idx'));
        $this->assertTrue(Schema::hasIndex('occ_audit', 'occ_audit_op_created_idx'));
    }

    public function test_system_doctor_command_reports_healthy_json_diagnostics(): void
    {
        $exitCode = Artisan::call('plld:doctor', ['--json' => true]);
        $payload = json_decode(Artisan::output(), true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame(0, $exitCode);
        $this->assertTrue($payload['healthy']);

        $byKey = array_column($payload['checks'], 'ok', 'key');
        $this->assertTrue($byKey['php_runtime']);
        $this->assertTrue($byKey['app_security']);
        $this->assertTrue($byKey['database']);
        $this->assertTrue($byKey['legal_catalog']);
        $this->assertTrue($byKey['writable_paths']);
    }

    public function test_unified_workspace_tasks_and_system_audit_enforce_role_boundaries(): void
    {
        $admin = $this->createAdmin();
        $adminToken = $admin->issueToken();

        $surveyor = User::query()->create([
            'username' => 'field_surveyor',
            'full_name' => 'Khảo sát viên hiện trường',
            'role' => 'staff',
            'is_active' => true,
            'password_hash' => 'Staff@Senior2026!',
        ]);
        $viewer = User::query()->create([
            'username' => 'project_viewer',
            'full_name' => 'Người xem dự án',
            'role' => 'staff',
            'is_active' => true,
            'password_hash' => 'Staff@Senior2026!',
        ]);

        $projectId = $this->withToken($adminToken)->postJson('/api/v1/occupation', [
            'op' => 'create',
            'company' => 'Công ty Thống Nhất',
            'name' => 'Đánh giá ĐKLĐ 2026',
            'agency' => 'Môi Trường Bảo Châu',
        ])->assertOk()->json('id');

        $jobId = $this->withToken($adminToken)->postJson('/api/v1/occupation', [
            'op' => 'job',
            'project' => $projectId,
            'revision' => 1,
            'factory' => 'Nhà máy A',
            'department' => 'Xưởng Cơ khí',
            'name' => 'Thợ tiện CNC',
            'site' => 'Khu máy CNC',
            'population' => 30,
            'margin' => 10,
            'basis' => 'Điều 4 Thông tư 03/2025',
        ])->assertOk()->json('id');

        $this->withToken($adminToken)->postJson('/api/v1/occupation', [
            'op' => 'workers',
            'project' => $projectId,
            'job' => $jobId,
            'revision' => 1,
            'rows' => [
                ['code' => 'TN-01', 'name' => 'Trần Văn Bình', 'shift' => 'Ca 1', 'minutes' => 480],
            ],
        ])->assertOk();

        DB::table('occ_members')->insert([
            ['project' => $projectId, 'user_id' => $surveyor->id, 'role' => 'surveyor'],
            ['project' => $projectId, 'user_id' => $viewer->id, 'role' => 'viewer'],
        ]);

        // Unified home routes keep everyone inside the main workspace (/)
        $this->postJson('/dang-nhap', ['username' => $viewer->username, 'password' => 'Staff@Senior2026!'])
            ->assertOk()
            ->assertJsonPath('home', '/?page=projects');

        $surveyorToken = $surveyor->issueToken();
        $viewerToken = $viewer->issueToken();

        // Surveyor sees assigned project & pending worker in unified myTasks
        $this->app['auth']->forgetGuards();
        $this->withToken($surveyorToken)->postJson('/api/v1/occupation', ['op' => 'myTasks'])
            ->assertOk()
            ->assertJsonPath('currentProjectId', $projectId)
            ->assertJsonPath('counts.total', 1)
            ->assertJsonPath('rows.0.code', 'TN-01');

        // Viewer is NOT a surveyor, so myTasks returns empty project queue
        $this->app['auth']->forgetGuards();
        $this->withToken($viewerToken)->postJson('/api/v1/occupation', ['op' => 'myTasks'])
            ->assertOk()
            ->assertJsonCount(0, 'projects')
            ->assertJsonCount(0, 'rows');

        // Project list includes jobsSummary for instant drawer expansion
        $this->withToken($viewerToken)->postJson('/api/v1/occupation', ['op' => 'list'])
            ->assertOk()
            ->assertJsonPath('projects.0.jobsSummary.0.name', 'Thợ tiện CNC')
            ->assertJsonPath('projects.0.jobsSummary.0.workersCount', 1);

        // Staff cannot access systemAudit; Admin can list and inspect audit payload details
        $this->app['auth']->forgetGuards();
        $this->withToken($surveyorToken)->postJson('/api/v1/occupation', ['op' => 'systemAudit'])
            ->assertForbidden();

        $this->app['auth']->forgetGuards();
        $auditRes = $this->withToken($adminToken)->postJson('/api/v1/occupation', ['op' => 'systemAudit'])
            ->assertOk()
            ->json();
        $this->assertNotEmpty($auditRes['rows']);

        $firstAuditId = $auditRes['rows'][0]['id'];
        $this->withToken($adminToken)->postJson('/api/v1/occupation', [
            'op' => 'systemAuditDetail',
            'id' => $firstAuditId,
        ])->assertOk()
            ->assertJsonPath('audit.id', $firstAuditId);

        // Filament /admin renders clean return button back to main workspace
        $this->postJson('/dang-nhap', ['username' => $admin->username, 'password' => 'Admin@Senior2026!'])->assertOk();
        $this->get('/admin')->assertOk()->assertSee('Không gian làm việc');
    }
}
