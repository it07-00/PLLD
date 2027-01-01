<?php

namespace Tests\Feature;

use App\Filament\Resources\ManageUsers;
use App\Livewire\ProjectDirectory;
use App\Livewire\SurveyQueue;
use App\Livewire\Workspace;
use App\Models\User;
use Filament\Actions\Testing\TestAction;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Livewire\Livewire;
use Tests\TestCase;

class PlatformTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $name = 'admin'): User
    {
        return User::create(['username' => $name, 'full_name' => 'Kiểm thử', 'role' => $name === 'admin' ? 'admin' : 'staff', 'is_active' => true, 'password_hash' => 'test-password-111']);
    }

    private function signIn(User $user)
    {
        return $this->postJson('/dang-nhap', ['username' => $user->username, 'password' => 'test-password-111'])
            ->assertOk()->assertJsonMissingPath('token')->assertSessionHas('plld_token_id');
    }

    public function test_portal_constrains_active_content_and_staff_cannot_edit_records(): void
    {
        $user = $this->account('employee');
        $this->signIn($user);
        $this->get('/')->assertOk()->assertHeader('Content-Security-Policy');
        Livewire::test(Workspace::class)->call('records', 'edit', ['items' => []])
            ->assertReturned(['status' => 403, 'error' => 'Bạn không có quyền thực hiện thao tác này.']);
        $this->withToken($user->issueToken())->postJson('/api/v1/edit', [])->assertForbidden();
    }

    public function test_logos_require_supported_raster_content(): void
    {
        $this->withToken($this->account()->issueToken());
        foreach (['svg+xml', 'png', 'jpeg'] as $mime) {
            $this->postJson('/api/v1/preferences', ['settingsRevision' => '', 'settings' => ['logo' => 'data:image/'.$mime.';base64,'.base64_encode('<svg/>')]])->assertUnprocessable();
        }
        $this->postJson('/api/v1/preferences', ['settingsRevision' => '', 'settings' => ['logo' => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+x1ZkAAAAASUVORK5CYII=']])->assertOk();
    }

    public function test_invalid_record_dates_are_validation_errors(): void
    {
        $this->withToken($this->account()->issueToken());
        foreach ([['date' => []], ['time' => []], ['date' => "2026-01-01\0"]] as $invalid) {
            $record = $invalid + ['id' => 'QA', 'date' => '2026-01-01', 'time' => '09:00'];
            $this->postJson('/api/v1/import', ['records' => [$record]])->assertUnprocessable();
        }
        $this->postJson('/api/v1/assign', ['items' => [['id' => 'QA']], 'companyName' => []])->assertUnprocessable();
        $this->postJson('/api/v1/purge', ['items' => [['id' => []]], 'emptyTrash' => true, 'confirm' => 'purge_trash'])->assertUnprocessable();
    }

    public function test_backup_retries_cannot_overwrite_or_resurrect_a_removed_snapshot(): void
    {
        $admin = $this->account();
        $this->withToken($admin->issueToken());
        $this->postJson('/api/v1/preferences', ['settingsRevision' => '', 'settings' => ['companyName' => 'QA']])->assertOk();
        $id = ['id' => 'qa-0123456789'];
        $first = $this->postJson('/api/v1/backup_create', $id)->assertOk()->json('backup');
        $this->travel(1)->seconds();
        $this->postJson('/api/v1/backup_create', $id)->assertOk()->assertJsonPath('backup', $first);
        $this->postJson('/api/v1/backup_remove', $id + ['confirm' => 'remove_backup'])->assertOk();
        $this->postJson('/api/v1/backup_create', $id)->assertConflict();
        $this->postJson('/api/v1/backup_read', $id)->assertNotFound();
        $id = ['id' => 'qa-0123456790'];
        $this->postJson('/api/v1/backup_create', $id)->assertOk();
        DB::table('plld_settings')->where('id', 'backup-meta:'.$admin->id.':'.$id['id'])->delete();
        $this->postJson('/api/v1/backup_create', $id)->assertConflict();
    }

    public function test_login_limit_follows_the_account_across_addresses(): void
    {
        $this->account('employee');
        for ($i = 1; $i <= 8; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.'.$i])
                ->postJson('/dang-nhap', ['username' => 'EMPLOYEE', 'password' => 'wrong'])->assertUnauthorized();
        }
        $this->postJson('/dang-nhap', ['username' => 'employee', 'password' => 'test-password-111'])->assertStatus(429);
    }

    public function test_password_attempts_are_limited_independently_of_login(): void
    {
        $employee = $this->account('employee');
        $this->withToken($employee->issueToken());
        $body = ['currentPassword' => 'incorrect', 'newPassword' => 'changed-password'];
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/change_password', $body)->assertStatus(400);
        }
        $this->postJson('/api/v1/change_password', $body)->assertStatus(429);
        $this->travel(61)->seconds();
        $this->postJson('/api/v1/change_password', $body)->assertStatus(400);
    }

    public function test_web_sessions_do_not_expose_tokens_or_allow_cross_account_actions(): void
    {
        $staff = $this->account('employee');
        $admin = $this->account();
        $this->signIn($staff)->assertJsonPath('home', '/');
        $this->get('/')->assertOk()->assertSee('workspace-actions')->assertDontSee('plld-api');
        $old = Livewire::test(Workspace::class)
            ->call('backups', 'backups', [])->assertReturned(['status' => 403, 'error' => 'Bạn không có quyền thực hiện thao tác này.'])
            ->call('records', 'purge', [])->assertReturned(['status' => 403, 'error' => 'Bạn không có quyền thực hiện thao tác này.'])
            ->call('team', 'users', [])->assertReturned(['status' => 403, 'error' => 'Bạn không có quyền thực hiện thao tác này.']);
        $this->signIn($admin)->assertJsonPath('home', '/');
        $old->call('loadWorkspace')->assertReturned(['status' => 401, 'error' => 'Phiên làm việc đã thay đổi. Hãy đăng nhập lại.']);
        $this->postJson('/dang-xuat')->assertNoContent();
        $this->assertGuest();
        $this->assertSame(0, $admin->tokens()->count());
        $this->get('/')->assertDontSee('workspace-actions');
    }

    public function test_team_edit_handles_an_account_that_no_longer_exists(): void
    {
        $admin = $this->account();
        $this->signIn($admin);
        $input = ['userId' => 12345, 'fullName' => 'Nguyễn Văn An', 'role' => 'staff'];
        $this->withToken($admin->issueToken())->postJson('/api/v1/update_user', $input)->assertNotFound();
        Livewire::test(Workspace::class)->call('team', 'update_user', $input)
            ->assertReturned(['status' => 404, 'error' => 'Không tìm thấy tài khoản.']);
    }

    public function test_web_password_rotation_keeps_current_session_and_revokes_prior_tokens(): void
    {
        $user = $this->account();
        $user->issueToken();
        $this->signIn($user);
        $this->assertSame(2, $user->tokens()->count());
        Livewire::test(Workspace::class)
            ->call('changePassword', ['currentPassword' => 'test-password-111', 'newPassword' => 'test-password-222'])
            ->assertReturned(['data' => []]);
        $this->assertSame(1, $user->tokens()->count());
        $this->get('/du-an')->assertOk();
        $this->postJson('/dang-xuat')->assertNoContent();
        $this->postJson('/dang-nhap', ['username' => 'admin', 'password' => 'test-password-111'])->assertUnauthorized();
        $this->postJson('/dang-nhap', ['username' => 'admin', 'password' => 'test-password-222'])->assertOk()->assertJsonMissingPath('token');
    }

    public function test_laravel_endpoints_preserve_old_shared_data_and_require_authorization(): void
    {
        $user = $this->account('member');
        DB::table('plld_records')->insert([
            'id' => 'prior', 'record_date' => '2025-02-01', 'updated_at' => '2025-02-01T01:00:00Z', 'server_updated_ms' => 1,
            'payload' => json_encode(['id' => 'prior', 'worker' => ['name' => 'Hồ sơ cũ']]),
        ]);
        $this->getJson('/api/v1/workspace')->assertUnauthorized();
        $this->postJson('/api/index.php?action=sync')->assertNotFound();
        $this->postJson('/api/index.php?action=login')->assertNotFound();
        $this->postJson('/api/v1/sync')->assertNotFound();
        $this->postJson('/phien')->assertNotFound();
        $token = $this->postJson('/api/v1/login', ['username' => $user->username, 'password' => 'test-password-111'])->assertOk()->json('token');
        $this->withToken($token)->getJson('/api/v1/workspace')->assertOk()->assertJsonPath('records.0.worker.name', 'Hồ sơ cũ');
        $this->withToken($token)->getJson('/api/v1/users')->assertForbidden();
        $this->withToken($token)->postJson('/api/v1/logout')->assertOk();
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/workspace')->assertUnauthorized();
    }

    public function test_livewire_directory_respects_membership_and_cannot_create_as_staff(): void
    {
        $admin = $this->account();
        $staff = $this->account('employee');
        Livewire::actingAs($admin)->test(ProjectDirectory::class)
            ->set('company', 'Nhà máy QA')->set('agency', 'Đơn vị QA')->set('name', 'Thử nghiệm')
            ->call('create')->assertHasNoErrors()->assertRedirect();
        Livewire::actingAs($staff)->test(ProjectDirectory::class)->assertDontSee('Nhà máy QA')->call('create')->assertForbidden();
        DB::table('occ_members')->insert(['project' => 1, 'user_id' => $staff->id, 'role' => 'viewer']);
        Livewire::actingAs($staff)->test(ProjectDirectory::class)->assertSee('Nhà máy QA')->set('query', 'khác')->assertDontSee('Nhà máy QA');
    }

    public function test_only_active_admin_can_use_filament_and_revocation_ends_portal_access(): void
    {
        $this->get('/admin')->assertRedirect('/');
        $member = $this->account('staff');
        $this->signIn($member);
        $this->get('/admin/users')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $admin = $this->account();
        $this->signIn($admin);
        $this->get('/admin/users')->assertOk();
        $this->get('/admin/projects')->assertOk()->assertSee('Tạo dự án');
        $this->get('/admin/projects?mode=companies')->assertOk()->assertSee('Tìm doanh nghiệp');
        $this->get('/viec-cua-toi')->assertOk()->assertSee('Việc của tôi');
        $admin->update(['is_active' => false]);
        $this->app['auth']->forgetGuards();
        $this->get('/du-an')->assertRedirect('/');
    }

    public function test_rule_catalog_and_existing_project_endpoints_use_the_same_service(): void
    {
        $user = $this->account();
        $token = $user->issueToken();
        $url = '/api/v1/occupation';
        $id = $this->withToken($token)->postJson($url, ['op' => 'create', 'name' => 'QA', 'company' => 'A', 'agency' => 'BC'])->assertOk()->json('id');
        $this->withToken($token)->postJson($url, ['op' => 'home', 'project' => $id])->assertOk()->assertJsonCount(54, 'project.rules');
        $this->withToken($token)->postJson($url, ['op' => 'member', 'project' => $id, 'revision' => 0])->assertConflict();
    }

    public function test_filament_can_create_and_disable_staff_without_replacing_the_password(): void
    {
        $admin = $this->account();
        $this->signIn($admin);
        $this->get('/admin/users')->assertOk();
        $panel = Livewire::actingAs($admin)->test(ManageUsers::class);
        $panel->callAction('create', [
            'username' => 'newstaff',
            'role' => 'staff',
            'full_name' => 'Nhân viên',
            'is_active' => true,
            'new_password' => 'test-staff-password',
        ])->assertHasNoErrors();
        $staff = User::where('username', 'newstaff')->firstOrFail();
        $this->assertTrue(Hash::check('test-staff-password', $staff->password_hash));
        $staff->issueToken();
        $panel->callAction(TestAction::make('edit')->table($staff), [
            'is_active' => false,
            'new_password' => '',
        ])->assertHasNoErrors();
        $this->assertFalse($staff->fresh()->is_active);
        $this->assertSame($staff->password_hash, $staff->fresh()->password_hash);
        $this->assertCount(0, $staff->tokens()->get());
    }

    public function test_project_workspace_supports_plan_schedule_shared_catalog_and_clean_cloning(): void
    {
        $admin = $this->account();
        $token = $admin->issueToken();
        $url = '/api/v1/occupation';

        // Shared catalog & devices
        $this->withToken($token)->postJson($url, ['op' => 'sharedCatalog'])
            ->assertOk()
            ->assertJsonCount(54, 'rules')
            ->assertJsonCount(0, 'devices');

        // Create project 2026 with job, assessment plan, worker, and A measurement
        $pid2026 = $this->withToken($token)->postJson($url, [
            'op' => 'create',
            'company' => 'Thermtrol',
            'name' => 'PLLĐ năm 2026',
            'agency' => 'Môi Trường Bảo Châu',
            'meta' => ['factory' => 'Nhà máy 1', 'startDate' => '2026-03-01'],
        ])->assertOk()->json('id');

        $jobId = $this->withToken($token)->postJson($url, [
            'op' => 'job',
            'project' => $pid2026,
            'revision' => 1,
            'factory' => 'Nhà máy 1',
            'department' => 'Xưởng ép',
            'name' => 'Vận hành máy',
            'site' => 'Khu A',
            'population' => 50,
            'margin' => 10,
            'basis' => 'Mẫu đại diện Điều 4',
        ])->assertOk()->json('id');

        // Save assessment plan (prevent duplicate factor 14.1 + 14.2)
        $this->withToken($token)->postJson($url, [
            'op' => 'savePlan',
            'project' => $pid2026,
            'job' => $jobId,
            'revision' => 1,
            'plan' => [['code' => '14.1'], ['code' => '14.2']],
        ])->assertStatus(422);

        $plan = [['code' => '4'], ['code' => '14.1'], ['code' => '15.2'], ['code' => '17.3'], ['code' => '21.3'], ['code' => '22.2']];
        $this->withToken($token)->postJson($url, [
            'op' => 'savePlan',
            'project' => $pid2026,
            'job' => $jobId,
            'revision' => 1,
            'plan' => $plan,
        ])->assertOk();

        // Add worker & measurement to 2026 project
        $this->withToken($token)->postJson($url, [
            'op' => 'workers',
            'project' => $pid2026,
            'job' => $jobId,
            'revision' => 2,
            'rows' => [['code' => 'NV01', 'name' => 'Lê Minh', 'shift' => 'Ca 1', 'minutes' => 480]],
        ])->assertOk();

        // Clone structure into 2027 project: copies jobs & assessment plan, excludes old workers/measurements/scores
        $clone = $this->withToken($token)->postJson($url, [
            'op' => 'clone',
            'source' => $pid2026,
            'name' => 'PLLĐ năm 2027',
        ])->assertOk()->json();

        $this->assertSame(1, $clone['jobsCopied']);
        $home2027 = $this->withToken($token)->postJson($url, ['op' => 'home', 'project' => $clone['id']])
            ->assertOk()
            ->json();
        $this->assertCount(1, $home2027['jobs']);
        $this->assertCount(0, $home2027['workers']);
        $this->assertSame(6, $home2027['jobs'][0]['planCount']);
        $this->assertSame('draft', $home2027['jobs'][0]['state']);
        $this->assertSame([], $home2027['devices']);

        // Edit project metadata & company/name
        $edited = $this->withToken($token)->postJson($url, [
            'op' => 'editProject',
            'project' => $clone['id'],
            'revision' => $home2027['project']['revision'],
            'company' => 'Thermtrol Việt Nam',
            'name' => 'PLLĐ năm 2027 (Chính thức)',
            'agency' => 'Môi Trường Bảo Châu',
            'meta' => ['projectCode' => 'PLLD-2027-001', 'factory' => 'Nhà máy 2'],
        ])->assertOk()->assertJsonPath('meta.projectCode', 'PLLD-2027-001');

        // Edit full job details while in draft
        $job2027 = $home2027['jobs'][0];
        $this->withToken($token)->postJson($url, [
            'op' => 'editJob',
            'project' => $clone['id'],
            'job' => $job2027['id'],
            'revision' => $job2027['revision'],
            'factory' => 'Nhà máy 2',
            'department' => 'Phân xưởng lắp ráp',
            'name' => 'Vận hành dây chuyền',
            'site' => 'Khu B',
            'population' => 60,
            'margin' => 10,
            'basis' => 'Cập nhật mẫu 2027',
        ])->assertOk();

        // Edit Group A measurement & edit worker even after survey draft exists
        $measureRes = $this->withToken($token)->postJson($url, [
            'op' => 'measures',
            'project' => $pid2026,
            'job' => $jobId,
            'revision' => 3,
            'rows' => [[
                'code' => '4',
                'position' => 'Máy ép 1',
                'shift' => 'Ca 1',
                'times' => ['2026-03-01T08:00', '2026-03-01T11:00', '2026-03-01T15:00'],
                'values' => [1.2, 1.5, 1.4],
                'pick' => 2,
                'basis' => 'Biên bản lần 1',
            ]],
        ])->assertOk();

        $open2026 = $this->withToken($token)->postJson($url, ['op' => 'open', 'project' => $pid2026, 'job' => $jobId])->assertOk()->json();
        $mid = $open2026['measures'][0]['id'];
        $wid = $open2026['workers'][0]['id'];

        $this->withToken($token)->postJson($url, [
            'op' => 'editMeasure',
            'project' => $pid2026,
            'job' => $jobId,
            'revision' => $open2026['job']['revision'],
            'id' => $mid,
            'row' => [
                'code' => '4',
                'position' => 'Máy ép 1 (Đã hiệu chỉnh)',
                'shift' => 'Ca 1',
                'times' => ['2026-03-01T08:00', '2026-03-01T11:00', '2026-03-01T15:00'],
                'values' => [1.2, 1.8, 1.4],
                'pick' => 2,
                'basis' => 'Biên bản hiệu chỉnh [TB-A04]',
            ],
        ])->assertOk();

        // Save survey draft first, then verify editWorker still works cleanly
        $this->withToken($token)->postJson($url, [
            'op' => 'save',
            'project' => $pid2026,
            'job' => $jobId,
            'worker' => $wid,
            'revision' => 0,
            'done' => false,
            'form' => ['answers' => ['14.1' => ['value' => 240, 'end' => 270]]],
        ])->assertOk();

        $revAfterEditM = $this->withToken($token)->postJson($url, ['op' => 'open', 'project' => $pid2026, 'job' => $jobId])->json('job.revision');
        $this->withToken($token)->postJson($url, [
            'op' => 'editWorker',
            'project' => $pid2026,
            'job' => $jobId,
            'revision' => $revAfterEditM,
            'worker' => $wid,
            'code' => 'NV01-A',
            'name' => 'Lê Minh Tuấn',
            'shift' => 'Ca 1',
            'minutes' => 480,
        ])->assertOk();

        // Verify single-request boot payloads (workspace includes projects, home withOpen includes detail)
        $this->withToken($token)->getJson('/api/v1/workspace')
            ->assertOk()
            ->assertJsonPath('projects.0.id', $clone['id']);

        $combinedHome = $this->withToken($token)->postJson($url, [
            'op' => 'home',
            'project' => $pid2026,
            'withOpen' => true,
        ])->assertOk()->json();
        $this->assertSame($jobId, $combinedHome['detail']['job']['id']);
        $this->assertSame('NV01-A', $combinedHome['detail']['workers'][0]['code']);
        $this->postJson($url, [
            'op' => 'save', 'project' => $pid2026, 'job' => $jobId, 'worker' => $wid,
            'revision' => 1, 'form' => ['answers' => []], 'done' => false,
        ])->assertConflict();

        // Update staff account info & delete draft job/project
        $staff = $this->account('staff_edit');
        $this->withToken($token)->postJson('/api/v1/update_user', [
            'userId' => $staff->id,
            'fullName' => 'Nguyễn Kỹ Thuật',
            'role' => 'staff',
        ])->assertOk()->assertJsonPath('user.fullName', 'Nguyễn Kỹ Thuật');

        $this->withToken($token)->postJson($url, [
            'op' => 'deleteProject', 'project' => $clone['id'], 'revision' => $edited->json('revision'),
        ])->assertOk();
    }

    public function test_field_queue_only_includes_assigned_survey_projects(): void
    {
        $staff = $this->account('employee');
        foreach (['surveyor', 'viewer', 'manager'] as $role) {
            $id = DB::table('occ_projects')->insertGetId(['company' => 'QA', 'name' => 'Project-'.$role, 'rules' => '{}', 'agency' => 'Lab']);
            DB::table('occ_members')->insert(['user_id' => $staff->id, 'role' => $role, 'project' => $id]);
        }
        $this->signIn($staff)->assertJsonPath('home', '/?page=tasks');
        Livewire::actingAs($staff)->test(SurveyQueue::class)
            ->assertSee('Project-surveyor')->assertDontSee('Project-viewer')->assertDontSee('Project-manager')
            ->set('project', $id)->assertSee('Không còn quyền khảo sát')->assertDontSee('Project-manager');
    }
}
