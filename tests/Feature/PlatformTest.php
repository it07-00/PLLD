<?php

namespace Tests\Feature;

use App\Livewire\ProjectDirectory;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Livewire\Livewire;
use Tests\TestCase;

class PlatformTest extends TestCase
{
    use RefreshDatabase;

    private function account(string $name = 'admin'): User
    {
        return User::create(['username' => $name, 'full_name' => 'Kiểm thử', 'role' => $name === 'admin' ? 'admin' : 'staff', 'is_active' => true, 'password_hash' => 'test-password-111']);
    }

    public function test_laravel_endpoints_preserve_old_shared_data_and_require_authorization(): void
    {
        $user = $this->account('member');
        DB::table('plld_records')->insert([
            'id' => 'prior', 'record_date' => '2025-02-01', 'updated_at' => '2025-02-01T01:00:00Z', 'server_updated_ms' => 1,
            'payload' => json_encode(['id' => 'prior', 'worker' => ['name' => 'Hồ sơ cũ']]),
        ]);
        $this->getJson('/api/v1/workspace')->assertUnauthorized();
        $this->postJson('/api/index.php?action=sync')->assertStatus(410);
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
        $this->withToken($member->issueToken())->postJson('/phien')->assertNoContent();
        $this->get('/admin/users')->assertForbidden();
        $this->app['auth']->forgetGuards();
        $admin = $this->account();
        $this->withToken($admin->issueToken())->postJson('/phien')->assertNoContent();
        $this->get('/admin/users')->assertOk();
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
        $this->withToken($token)->postJson('/api/index.php?action=occupation', ['op' => 'home', 'project' => $id])->assertOk()->assertJsonCount(54, 'project.rules');
        $this->withToken($token)->postJson($url, ['op' => 'member', 'project' => $id, 'revision' => 0])->assertConflict();
    }

    public function test_filament_can_create_and_disable_staff_without_replacing_the_password(): void
    {
        $admin = $this->account();
        $this->withToken($admin->issueToken())->postJson('/phien')->assertNoContent();
        $this->get('/admin/users')->assertOk();
        $panel = Livewire::actingAs($admin)->test(\App\Filament\Resources\ManageUsers::class);
        $panel->callAction('create', [
            'username' => 'newstaff',
            'role' => 'staff',
            'full_name' => 'Nhân viên',
            'is_active' => true,
            'new_password' => 'test-staff-password',
        ])->assertHasNoErrors();
        $staff = User::where('username', 'newstaff')->firstOrFail();
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('test-staff-password', $staff->password_hash));
        $staff->issueToken();
        $panel->callAction(\Filament\Actions\Testing\TestAction::make('edit')->table($staff), [
            'is_active' => false,
            'new_password' => '',
        ])->assertHasNoErrors();
        $this->assertFalse($staff->fresh()->is_active);
        $this->assertSame($staff->password_hash, $staff->fresh()->password_hash);
        $this->assertCount(0, $staff->tokens()->get());
    }
}
