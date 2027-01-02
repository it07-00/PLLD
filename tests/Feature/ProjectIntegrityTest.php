<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Livewire\Workspace;
use App\Models\User;
use App\Support\PortalSession;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Livewire\Livewire;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

final class ProjectIntegrityTest extends TestCase
{
    use RefreshDatabase;

    private int $project;

    protected function setUp(): void
    {
        parent::setUp();
        $admin = User::create([
            'username' => 'project_admin', 'full_name' => 'Quản trị dự án',
            'role' => 'admin', 'is_active' => true, 'password_hash' => 'password-for-tests',
        ]);
        $this->withToken($admin->issueToken());
        $this->project = $this->postJson('/api/v1/occupation', [
            'op' => 'create', 'company' => 'Nhà máy', 'agency' => 'Đơn vị', 'name' => 'Kỳ 1',
            'meta' => ['factory' => 'Xưởng 1', 'startDate' => '2026-05-02', 'note' => 'Ca ngày'],
        ])->assertOk()->json('id');
    }

    private function requestProject(string $op, array $fields = []): TestResponse
    {
        return $this->postJson('/api/v1/occupation', ['op' => $op, 'project' => $this->project] + $fields);
    }

    public function test_schedule_edits_preserve_untouched_fields_and_reject_stale_project_forms(): void
    {
        $this->requestProject('projectMeta', ['revision' => 1, 'meta' => ['lead' => 'An']])
            ->assertOk()->assertJsonPath('revision', 2)->assertJsonPath('meta.factory', 'Xưởng 1');

        $this->requestProject('projectMeta', ['revision' => 1, 'meta' => ['lead' => 'Bình']])->assertConflict();
        $this->requestProject('editProject', [
            'revision' => 1, 'company' => 'A', 'agency' => 'B', 'name' => 'C',
        ])->assertConflict();
        $this->requestProject('home')->assertOk()->assertJsonPath('meta.lead', 'An')
            ->assertJsonPath('meta.note', 'Ca ngày')->assertJsonPath('project.name', 'Kỳ 1');
    }

    public function test_invalid_dates_and_status_cannot_replace_a_valid_schedule(): void
    {
        foreach ([
            ['startDate' => '2026-02-29'],
            ['endDate' => '2026-05-01'],
            ['scheduleStatus' => 'invalid'],
        ] as $meta) {
            $this->requestProject('projectMeta', compact('meta') + ['revision' => 1])->assertUnprocessable();
        }
        $this->requestProject('home')->assertJsonPath('project.revision', 1)->assertJsonPath('meta.startDate', '2026-05-02');
    }

    public function test_deleting_a_project_requires_the_version_the_admin_reviewed(): void
    {
        $this->requestProject('projectMeta', ['revision' => 1, 'meta' => ['lead' => 'An']])->assertOk();
        $this->requestProject('deleteProject')->assertConflict();
        $this->requestProject('deleteProject', ['revision' => 1])->assertConflict();
        $this->requestProject('deleteProject', ['revision' => 2])->assertOk();
    }

    private function createJob(int $revision = 1): int
    {
        return $this->requestProject('job', [
            'revision' => $revision, 'name' => 'Nghề '.$revision, 'factory' => 'Nhà máy',
            'department' => 'Tổ', 'site' => 'Xưởng', 'population' => 2, 'margin' => 0, 'basis' => 'Toàn bộ',
        ])->assertOk()->json('id');
    }

    private function roster(): array
    {
        return [
            ['code' => '01', 'name' => 'An', 'shift' => 'A', 'minutes' => 480],
            ['code' => '02', 'name' => 'Bình', 'shift' => 'A', 'minutes' => 480],
        ];
    }

    public function test_editing_an_unstarted_worker_invalidates_open_forms_without_creating_a_draft(): void
    {
        $job = $this->createJob();
        $this->requestProject('workers', ['job' => $job, 'revision' => 1, 'rows' => $this->roster()])->assertOk();
        $worker = $this->requestProject('open', compact('job'))->json('workers.0.id');
        $key = compact('job', 'worker');
        $edit = $key + ['revision' => 2, 'minutes' => 360] + $this->roster()[0];
        $this->requestProject('editWorker', $edit)->assertOk();
        $this->requestProject('editWorker', $edit)->assertConflict();
        $this->requestProject('save', $key + ['revision' => 0, 'form' => ['answers' => []]])->assertConflict();
        $this->requestProject('survey', $key)->assertOk()->assertJsonPath('worker.revision', 1)
            ->assertJsonPath('worker.modified', null)->assertJsonPath('worker.minutes', 360)->assertJsonPath('worker.payload', []);
        $this->requestProject('removeWorker', $key + ['revision' => 3])->assertOk();
    }

    public function test_invalid_import_rolls_back_and_population_cannot_shrink_below_roster(): void
    {
        $job = $this->createJob();
        $version = ['job' => $job, 'revision' => 1];
        $this->requestProject('workers', $version + ['rows' => [$this->roster()[0], 'invalid']])->assertUnprocessable();
        $this->requestProject('open', compact('job'))->assertJsonCount(0, 'workers')->assertJsonPath('job.revision', 1);
        $this->requestProject('workers', $version + ['rows' => $this->roster()])->assertOk();
        $this->requestProject('editJob', compact('job') + [
            'revision' => 2, 'population' => 1, 'margin' => 0, 'basis' => 'Toàn bộ',
        ])->assertUnprocessable();
        $this->requestProject('open', compact('job'))->assertJsonPath('job.population', 2);
    }

    public function test_plan_and_calculation_reject_foreign_workers_and_invalid_measure_links(): void
    {
        $first = $this->createJob();
        $this->requestProject('workers', ['job' => $first, 'revision' => 1, 'rows' => $this->roster()])->assertOk();
        $worker = $this->requestProject('open', ['job' => $first])->json('workers.0.id');
        $job = $this->createJob(2);
        foreach (['savePlan', 'calculate'] as $op) {
            foreach ([['worker' => $worker], ['sources' => [9999]], ['sources' => 'invalid']] as $link) {
                $this->requestProject($op, [
                    'job' => $job, 'revision' => 1, 'plan' => [['code' => '4'] + $link],
                ])->assertUnprocessable();
            }
        }
        $this->requestProject('savePlan', [
            'job' => $job, 'revision' => 1, 'plan' => [['code' => '4']],
        ])->assertOk();
    }

    public function test_incomplete_scoring_stays_draft_and_report_uses_current_project_data(): void
    {
        $job = $this->createJob();
        $this->requestProject('calculate', compact('job') + ['revision' => 1, 'plan' => []])
            ->assertOk()->assertJsonPath('state', 'draft')->assertJsonPath('jobRevision', 2);
        $this->requestProject('editProject', [
            'revision' => 2, 'company' => 'Đơn vị mới', 'name' => 'Kỳ 2', 'agency' => 'Bảo Châu',
        ])->assertOk();
        $this->requestProject('report', compact('job') + ['revision' => 2])
            ->assertOk()->assertJsonPath('project.company', 'Đơn vị mới')->assertJsonPath('project.name', 'Kỳ 2')
            ->assertJsonMissingPath('project.rules')->assertJsonPath('job.state', 'draft');
        $this->requestProject('reportPage', compact('job') + ['revision' => 1])->assertConflict();
    }

    public function test_malformed_catalog_and_schedule_updates_are_rejected_and_drafts_default_to_unfinished(): void
    {
        foreach ([
            ['projectMeta', ['meta' => 'bad']],
            ['sharedCatalog', ['sub' => []]],
            ['sharedCatalog', ['sub' => 'rule', 'rule' => 'bad']],
            ['rule', []],
        ] as [$op, $fields]) {
            $this->requestProject($op, $fields + ['revision' => 1])->assertUnprocessable();
        }

        $job = $this->createJob();
        $this->requestProject('workers', compact('job') + ['revision' => 1, 'rows' => $this->roster()])->assertOk();
        $worker = $this->requestProject('open', compact('job'))->json('workers.0.id');
        $draft = compact('job', 'worker') + ['revision' => 0, 'form' => ['answers' => []]];
        $this->requestProject('save', $draft + ['done' => 'true'])->assertUnprocessable();
        $this->requestProject('save', $draft)->assertOk()->assertJsonPath('revision', 1);
        $this->requestProject('save', $draft)->assertConflict();
        $this->requestProject('survey', compact('job', 'worker'))->assertJsonPath('worker.done', 0);
    }

    public function test_listing_projects_loads_all_schedules_in_a_single_query(): void
    {
        $this->requestProject('create', [
            'company' => 'Đơn vị 2', 'agency' => 'Đơn vị', 'name' => 'Kỳ 2',
            'meta' => ['factory' => 'Xưởng 2'],
        ])->assertOk();
        $this->assertSingleQueryFor('plld_settings', function () {
            $this->requestProject('list')->assertOk()->assertJsonPath('projects.0.meta.factory', 'Xưởng 2')
                ->assertJsonPath('projects.1.meta.factory', 'Xưởng 1');
        });
    }

    public function test_scoring_reads_selected_answers_in_bulk_without_sending_them_to_the_roster(): void
    {
        $job = $this->createJob();
        $this->requestProject('workers', compact('job') + ['revision' => 1, 'rows' => $this->roster()])->assertOk();
        $people = $this->requestProject('open', compact('job'))->json('workers');
        $plan = [
            ['code' => '14.1', 'worker' => $people[0]['id']],
            ['code' => '21.2', 'worker' => $people[1]['id']],
        ];
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 2])->assertOk();
        $this->assertSingleQueryFor('occ_surveys', function () use ($job) {
            $this->requestProject('open', compact('job'))->assertOk()
                ->assertJsonMissingPath('workers.0.payload')->assertJsonMissingPath('workers.1.payload');
        });
    }

    private function pulseJob(int $job, float $pulse = 85.5): array
    {
        $rows = array_map(fn ($row) => ['code' => $job.'-'.$row['code']] + $row, $this->roster());
        $this->requestProject('workers', compact('job', 'rows') + ['revision' => 1])->assertOk();
        $detail = $this->requestProject('open', compact('job'))->json();
        $answers = [];
        foreach ($detail['job']['rules'] as $rule) {
            if ($rule['group'] !== 'A') {
                $answers[$rule['code']] = ['status' => 'na', 'note' => 'QA'];
            }
        }
        foreach ($detail['workers'] as $person) {
            $answers['12.1'] = ['value' => $pulse, 'individual' => true, 'observations' => 'QA', 'note' => 'QA'];
            $form = ['times' => ['2026-12-01T07:00', '2026-12-01T11:00', '2026-12-01T14:00'], 'answers' => $answers];
            $this->requestProject('save', compact('job', 'form') + ['worker' => $person['id'], 'done' => true, 'revision' => 0])->assertOk();
        }
        $plan = [['code' => '12.1', 'pulseMode' => 'shift', 'worker' => $detail['workers'][0]['id'], 'minutes' => 480, 'reason' => 'QA']];
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 4])->assertOk();

        return $this->requestProject('open', compact('job'))->assertOk()->json('check');
    }

    public function test_expert_decisions_are_scoped_reviewed_and_never_rewrite_inputs(): void
    {
        $job = $this->createJob();
        $before = $this->createJob(2);
        $check = $this->pulseJob($job);
        $this->assertSame([], $check['lines']);
        $issue = $check['issues'][0];
        $this->assertSame([3, 4], $issue['choices']);
        $this->assertSame(85.5, $issue['value']);
        $raw = DB::table('occ_surveys')->pluck('payload')->all();
        $this->requestProject('expertPropose', compact('job') + ['revision' => 5])->assertForbidden();
        $admin = User::where('role', 'admin')->firstOrFail()->issueToken();
        $tokens = [];
        foreach (['technician', 'reviewer', 'approver'] as $role) {
            $user = User::create(['username' => 'expert_'.$role, 'full_name' => $role, 'role' => 'staff', 'is_active' => true, 'password_hash' => 'password-for-tests']);
            DB::table('occ_members')->insert(['project' => $this->project, 'role' => $role, 'user_id' => $user->id]);
            $tokens[$role] = $user->issueToken();
        }
        $grant = ['userId' => $user->id, 'enabled' => true, 'revision' => 3];
        $send = function (string $role, string $op, int $revision, string $action = '', array $extra = []) use ($tokens, $job, $issue) {
            app('auth')->forgetGuards();
            $this->withToken($tokens[$role]);

            return $this->requestProject($op, $extra + compact('job', 'revision', 'action') + [
                'key' => $issue['key'], 'scope' => 'case', 'score' => 4, 'note' => 'Đối chiếu hai khoảng', 'basis' => 'Biên bản QA',
            ]);
        };
        $send('reviewer', 'expertPropose', 5)->assertForbidden();
        $send('technician', 'expertPropose', 5, '', ['score' => 6])->assertUnprocessable();
        $send('technician', 'expertPropose', 5, '', ['key' => 'forged'])->assertConflict();
        $send('technician', 'expertPropose', 5)->assertOk();
        $send('approver', 'expertDecide', 6, 'approve')->assertConflict();
        $send('reviewer', 'expertReview', 5, 'pass')->assertConflict();
        $send('reviewer', 'expertReview', 6, 'return')->assertOk();
        $rule = ['scope' => 'rule', 'effective' => now('Asia/Ho_Chi_Minh')->toDateString()];
        $send('technician', 'expertPropose', 7, '', ['effective' => '2000-01-01'] + $rule)->assertUnprocessable();
        $send('technician', 'expertPropose', 7, '', $rule)->assertOk();
        $send('reviewer', 'expertReview', 8, 'pass', $rule)->assertOk();
        $send('approver', 'expertDecide', 9, 'approve', $rule)->assertForbidden();
        $this->requestProject('expertGrant', $grant)->assertForbidden();
        app('auth')->forgetGuards();
        $this->withToken($admin);
        $this->requestProject('expertGrant', $grant)->assertOk();
        $send('approver', 'expertDecide', 9, 'approve', $rule)->assertOk();
        $this->requestProject('open', compact('job'))->assertJsonCount(0, 'check.lines');
        $send('technician', 'expertPropose', 10)->assertOk();
        $tech = User::where('username', 'expert_technician')->firstOrFail();
        $member = DB::table('occ_members')->where('project', $this->project)->where('user_id', $tech->id);
        $member->update(['role' => 'reviewer']);
        $send('technician', 'expertReview', 11, 'pass')->assertForbidden();
        $member->update(['role' => 'technician']);
        $send('reviewer', 'expertReview', 11, 'pass')->assertOk();
        $member->update(['role' => 'approver']);
        $send('technician', 'expertDecide', 12, 'approve')->assertForbidden();
        $member->update(['role' => 'technician']);
        $slot = DB::table('plld_settings')->where('id', 'occ_expert:job:'.$job);
        $original = $slot->value('payload');
        $state = json_decode($original, true);
        $last = array_key_last($state['history']);
        $state['history'][$last]['proposer'] = (string) $user->id;
        $slot->update(['payload' => json_encode($state)]);
        $send('approver', 'expertDecide', 12, 'approve')->assertForbidden();
        $state['history'][$last]['proposer'] = '999999';
        $slot->update(['payload' => json_encode($state)]);
        $send('approver', 'expertDecide', 12, 'approve')->assertForbidden();
        $slot->update(['payload' => $original]);
        $send('approver', 'expertDecide', 12, 'approve', ['score' => 6])->assertUnprocessable();
        $send('approver', 'expertDecide', 12, 'approve', ['basis' => ''])->assertUnprocessable();
        $send('approver', 'expertDecide', 12, 'approve', ['score' => 3])->assertOk();
        $this->requestProject('open', compact('job'))->assertJsonPath('check.lines.0.base', 3)
            ->assertJsonPath('check.lines.0.value', 85.5)->assertJsonPath('check.lines.0.decision.by', 'expert_approver')
            ->assertJsonCount(8, 'expert.history');
        $this->assertSame($raw, DB::table('occ_surveys')->pluck('payload')->all());
        app('auth')->forgetGuards();
        $this->withToken($admin);
        $this->assertEmpty($this->pulseJob($before)['lines']);
        $versionOne = $this->createJob(4);
        $after = $this->pulseJob($versionOne);
        $this->assertSame(4, $after['lines'][0]['base']);
        $this->assertSame(1, $after['lines'][0]['decision']['version']);
        $this->assertEmpty($this->pulseJob($this->createJob(5), 85.4)['lines']);
        $future = ['effective' => now('Asia/Ho_Chi_Minh')->addDay()->toDateString(), 'score' => 3] + $rule;
        $send('technician', 'expertPropose', 13, '', $future)->assertOk();
        $send('reviewer', 'expertReview', 14, 'pass', $future)->assertOk();
        $send('approver', 'expertDecide', 15, 'reject', $future)->assertOk();
        $send('technician', 'expertPropose', 16, '', $future)->assertOk();
        $send('reviewer', 'expertReview', 17, 'pass', $future)->assertOk();
        $send('approver', 'expertDecide', 18, 'approve', $future)->assertOk();
        app('auth')->forgetGuards();
        $this->withToken($admin);
        $this->assertSame(1, $this->pulseJob($this->createJob(6))['lines'][0]['decision']['version']);
        $this->travel(1)->days();
        $this->assertSame(2, $this->pulseJob($this->createJob(7))['lines'][0]['decision']['version']);
        $this->requestProject('open', ['job' => $versionOne])->assertJsonPath('check.lines.0.base', 4)
            ->assertJsonPath('check.lines.0.decision.version', 1);
        $this->travelBack();
        $this->requestProject('expertGrant', ['enabled' => false, 'revision' => 8] + $grant)->assertOk();
        $this->requestProject('home')->assertJsonCount(0, 'expertAccess.grants');
        $worker = $check['plan'][0]['worker'];
        $form = json_decode($raw[0], true);
        $form['answers']['12.1']['observations'] = 'Bổ sung';
        $this->requestProject('save', compact('job', 'worker', 'form') + ['revision' => 1, 'done' => true])->assertOk();
        $this->requestProject('open', compact('job'))->assertJsonCount(0, 'check.lines');
    }

    public function test_shift_pulse_uses_all_individual_records_without_exposing_questionnaires(): void
    {
        $job = $this->createJob();
        $this->requestProject('workers', compact('job') + ['revision' => 1, 'rows' => $this->roster()])->assertOk();
        $detail = $this->requestProject('open', compact('job'))->json();
        $answers = [];
        foreach ($detail['job']['rules'] as $rule) {
            if ($rule['group'] !== 'A') {
                $answers[$rule['code']] = ['status' => 'na', 'note' => 'QA'];
            }
        }
        foreach ($detail['workers'] as $i => $person) {
            $answers['12.1'] = ['value' => [85.5, 82.5][$i], 'individual' => true, 'observations' => 'QA', 'note' => 'QA'];
            $form = ['times' => ['2026-12-01T07:00', '2026-12-01T11:00', '2026-12-01T14:00'], 'answers' => $answers];
            $this->requestProject('save', compact('job', 'form') + ['worker' => $person['id'], 'done' => true, 'revision' => 0])->assertOk();
        }
        $plan = [['code' => '12.1', 'pulseMode' => 'shift', 'worker' => $detail['workers'][0]['id'], 'minutes' => 480, 'reason' => 'QA']];
        $revision = $this->requestProject('open', compact('job'))->json('job.revision');
        $this->requestProject('savePlan', compact('job', 'plan', 'revision'))->assertOk();
        $this->requestProject('open', compact('job'))->assertOk()->assertJsonMissingPath('workers.1.payload')
            ->assertJsonPath('check.lines.0.value', 84)->assertJsonPath('check.lines.0.base', 3)->assertJsonCount(2, 'check.lines.0.samples');
    }

    private function assertSingleQueryFor(string $table, callable $request): void
    {
        $db = app('db')->connection();
        $db->enableQueryLog();
        try {
            $request();
            $queries = array_filter($db->getQueryLog(), fn (array $q) => str_contains($q['query'], $table));
            $this->assertCount(1, $queries);
        } finally {
            $db->disableQueryLog();
            $db->flushQueryLog();
        }
    }

    public function test_representative_cannot_be_removed_until_unlinked_from_the_plan(): void
    {
        $job = $this->createJob();
        $this->requestProject('workers', compact('job') + ['revision' => 1, 'rows' => $this->roster()])->assertOk();
        $worker = $this->requestProject('open', compact('job'))->json('workers.0.id');
        $plan = [['code' => '14.1', 'worker' => $worker]];
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 2])->assertOk();
        $this->requestProject('removeWorker', compact('job', 'worker') + ['revision' => 3])->assertUnprocessable();
        $this->requestProject('savePlan', compact('job') + ['revision' => 3, 'plan' => [['code' => '14.1']]])->assertOk();
        $this->requestProject('removeWorker', compact('job', 'worker') + ['revision' => 4])->assertOk();
    }

    public function test_shared_rule_and_device_versions_reject_stale_updates_independently(): void
    {
        $catalog = $this->requestProject('sharedCatalog')->assertOk()->json();
        $rule = $catalog['rules']['5'];
        $rule['version'] = 'QA-v2';
        $input = ['sub' => 'rule', 'rule' => $rule, 'revision' => $catalog['rulesRevision']];
        $this->requestProject('sharedCatalog', $input)->assertOk()->assertJsonPath('rulesRevision', 1);
        $input['rule']['version'] = 'stale';
        $this->requestProject('sharedCatalog', $input)->assertConflict();
        $this->requestProject('sharedCatalog', ['sub' => 'devices', 'devices' => [], 'revision' => $catalog['devicesRevision']])->assertOk();
        $this->requestProject('sharedCatalog')->assertJsonPath('rules.5.version', 'QA-v2')->assertJsonPath('devicesRevision', 1);
    }

    public function test_calibration_is_verified_for_measurement_dates_and_archived_with_the_measurement(): void
    {
        $job = $this->createJob();
        $device = ['name' => 'Đo bụi', 'code' => 'TB1', 'group' => 'A', 'status' => 'Đạt hiệu chuẩn'];
        $save = fn ($items, $revision = 0) => $this->requestProject('sharedCatalog', ['sub' => 'devices', 'devices' => $items, 'revision' => $revision]);
        $save([$device])->assertUnprocessable();
        $device += ['serial' => 'SN1', 'certificate' => 'HC1', 'calibratedOn' => '2026-01-01', 'calibrationDate' => '2026-02-01'];
        $save([$device, $device])->assertUnprocessable();
        $save([$device])->assertOk();
        $measure = ['code' => '4', 'position' => 'Khu 1', 'shift' => 'A', 'values' => [1, 2, 3], 'pick' => 1, 'basis' => 'Đại diện', 'deviceCode' => 'TB1', 'device' => ['serial' => 'wrong']];
        $send = fn ($day) => $this->requestProject('measures', ['job' => $job, 'revision' => 1, 'rows' => [$measure + ['times' => [$day.'T08:00', $day.'T10:00', $day.'T12:00']]]]);
        $send('2026-02-02')->assertUnprocessable();
        $send('2026-02-01')->assertOk();
        $save([])->assertConflict();
        $save([], 1)->assertOk();
        $this->requestProject('open', compact('job'))->assertJsonPath('measures.0.payload.device.serial', 'SN1');
    }

    public function test_environment_standards_are_versioned_and_pinned_to_the_measurement(): void
    {
        $job = $this->createJob();
        $row = ['code' => '5', 'position' => 'Máy A', 'shift' => '1', 'standardId' => 'noise-0',
            'times' => ['2026-04-01T08:00', '2026-04-01T10:00', '2026-04-01T12:00'],
            'values' => [95, '99,3', 97], 'pick' => 2, 'basis' => 'Test', 'standardLimit' => 70, 'standardRef' => 'wrong'];
        $this->requestProject('measures', ['job' => $job, 'revision' => 1, 'rows' => [$row]])->assertOk();
        $measure = $this->requestProject('open', compact('job'))->assertJsonPath('measures.0.payload.standardLimit', 85)->json('measures.0');
        $this->assertStringContainsString('QCVN 24', $measure['payload']['standardRef']);
        $input = ['sub' => 'standards', 'revision' => 0, 'standard' => [
            'code' => '5', 'id' => 'noise-0', 'from' => '2026-04-01', 'label' => '8h', 'limit' => 84, 'ref' => 'Test',
        ]];
        $this->requestProject('sharedCatalog', $input)->assertOk()->assertJsonPath('standards.revision', 1);
        $this->requestProject('sharedCatalog', $input)->assertConflict();
        $this->requestProject('home')->assertJsonPath('standards.revision', 1);
        $saved = $measure['payload'];
        $saved['standardLimit'] = 50;
        $this->requestProject('editMeasure', ['job' => $job, 'revision' => 2, 'id' => $measure['id'], 'row' => $saved])->assertOk();
        $row['position'] = 'Máy B';
        $this->requestProject('measures', ['job' => $job, 'revision' => 3, 'rows' => [$row]])->assertOk();
        $byPosition = collect($this->requestProject('open', compact('job'))->json('measures'))->keyBy('positionName');
        $this->assertSame(85, $byPosition['Máy A']['payload']['standardLimit']);
        $this->assertSame(84, $byPosition['Máy B']['payload']['standardLimit']);
    }

    public function test_chemical_corrections_are_recomputed_on_edit_and_preserved_in_storage(): void
    {
        $job = $this->createJob();
        $row = ['code' => '3', 'position' => 'Máy A', 'shift' => '1', 'standardId' => 'chem-1-TWA',
            'times' => ['2026-04-01T08:00', '2026-04-01T10:00', '2026-04-01T12:00'],
            'values' => [80, 90, 100], 'pick' => 2, 'basis' => 'Test', 'standardLimit' => 1,
            'twaBasis' => 'day', 'standardParameter' => '10', 'ppmWeight' => '58,08'];
        $this->requestProject('measures', ['job' => $job, 'revision' => 1, 'rows' => [$row]])->assertOk();
        $measure = $this->requestProject('open', compact('job'))->assertJsonPath('measures.0.payload.readingUnit', 'ppm')->json('measures.0');
        $saved = $measure['payload'];
        $this->assertEqualsWithDelta(140 * 24.45 / 58.08, $saved['standardLimit'], 1e-10);
        $saved['twaBasis'] = 'week';
        $saved['standardParameter'] = '48';
        $saved['standardLimit'] = 1;
        $this->requestProject('editMeasure', ['job' => $job, 'revision' => 2, 'id' => $measure['id'], 'row' => $saved])->assertOk();
        $updated = $this->requestProject('open', compact('job'))->assertJsonPath('measures.0.payload.twaBasis', 'week')
            ->assertJsonPath('measures.0.payload.ppmWeight', '58,08')->json('measures.0.payload');
        $this->assertEqualsWithDelta(156.25 * 24.45 / 58.08, $updated['standardLimit'], 1e-10);
        $this->assertStringContainsString('48 giờ/tuần', $updated['standardRef']);
    }

    public function test_admin_cannot_change_a_chemical_period_or_extend_a_retired_limit(): void
    {
        $input = ['sub' => 'standards', 'revision' => 0, 'standard' => [
            'code' => '3', 'id' => 'qd-1-STEL', 'from' => '2025-10-01', 'label' => 'Acrolein', 'ref' => 'QA',
            'unit' => 'mg/m³', 'limit' => '0.5', 'period' => 'STEL',
        ]];
        $this->requestProject('sharedCatalog', $input)->assertUnprocessable();
        $input['standard']['from'] = '2025-09-01';
        $input['standard']['period'] = 'TWA';
        $this->requestProject('sharedCatalog', $input)->assertUnprocessable();
        $input['standard']['period'] = 'STEL';
        $rows = $this->requestProject('sharedCatalog', $input)->assertOk()->json('standards.rows');
        $this->assertSame('2025-10-01', end($rows)['until']);
    }

    public function test_only_admin_can_change_environment_limits_and_invalid_profiles_are_rejected(): void
    {
        $input = ['sub' => 'standards', 'revision' => 0, 'standard' => [
            'code' => '4', 'id' => 'dust-test', 'from' => '2026-03-01', 'label' => 'Bụi', 'ref' => 'QA', 'unit' => 'mg/m³', 'limit' => 0,
        ]];
        $this->requestProject('sharedCatalog', $input)->assertUnprocessable();
        $input['standard']['limit'] = '0,5';
        $staff = User::create(['username' => 'staff_limits', 'full_name' => 'QA', 'role' => 'staff', 'is_active' => 1, 'password_hash' => 'test-password']);
        $this->app['auth']->forgetGuards();
        $this->withToken($staff->issueToken())->requestProject('sharedCatalog', $input)->assertForbidden();
        $this->requestProject('sharedCatalog')->assertJsonPath('standards.revision', 0);
    }

    public function test_raw_noise_preserves_readings_and_limit_when_edited(): void
    {
        $job = $this->createJob();
        $row = [
            'code' => '5', 'position' => 'Máy 1', 'shift' => 'A', 'readingMode' => 'raw',
            'times' => ['2026-03-01T08:00', '2026-03-01T11:00', '2026-03-01T15:00'],
            'values' => [95, '99,3', 97], 'pick' => 2, 'basis' => 'Biên bản', 'standardLimit' => 85, 'standardRef' => 'QA',
        ];
        $this->requestProject('measures', compact('job') + ['revision' => 1, 'rows' => [$row]])->assertOk();
        $id = $this->requestProject('open', compact('job'))->assertJsonPath('measures.0.payload.values.1', '99,3')->json('measures.0.id');
        $row['standardLimit'] = 86;
        $this->requestProject('editMeasure', compact('job', 'id', 'row') + ['revision' => 2])->assertOk();
        $this->requestProject('open', compact('job'))->assertJsonPath('measures.0.payload.standardLimit', 86)
            ->assertJsonPath('measures.0.payload.standardRef', 'QA')->assertJsonPath('measures.0.payload.readingMode', 'raw')
            ->assertJsonPath('measures.0.payload.values.1', '99,3');
    }

    public function test_measure_cannot_be_deleted_until_unlinked_from_the_plan(): void
    {
        $job = $this->createJob();
        $this->requestProject('measures', compact('job') + ['revision' => 1, 'rows' => [[
            'code' => '4', 'position' => 'Máy 1', 'shift' => 'A',
            'times' => ['2026-03-01T08:00', '2026-03-01T11:00', '2026-03-01T15:00'],
            'values' => [1.2, 1.5, 1.4], 'pick' => 2, 'basis' => 'Biên bản lần 1',
        ]]])->assertOk();
        $id = $this->requestProject('open', compact('job'))->json('measures.0.id');
        $plan = [['code' => '4', 'sources' => [$id]]];
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 2])->assertOk();
        $this->requestProject('deleteMeasure', compact('job', 'id') + ['revision' => 3])->assertUnprocessable();
        $this->requestProject('savePlan', compact('job') + ['revision' => 3, 'plan' => [['code' => '4']]])->assertOk();
        $this->requestProject('deleteMeasure', compact('job', 'id') + ['revision' => 4])->assertOk();
    }

    public function test_plan_keeps_zero_minutes_distinct_from_an_unanswered_duration(): void
    {
        $job = $this->createJob();
        $plan = [
            ['code' => '14.1', 'minutes' => 0],
            ['code' => '21.2', 'minutes' => '0'],
            ['code' => '22.2', 'minutes' => ''],
        ];
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 1])->assertOk();
        $this->requestProject('open', compact('job'))->assertOk()
            ->assertJsonPath('check.plan.0.minutes', 0)->assertJsonPath('check.plan.1.minutes', 0)
            ->assertJsonMissingPath('check.plan.2.minutes');
    }

    public function test_one_save_stores_main_and_supplementary_indicators_and_counts_distinct_factors(): void
    {
        $job = $this->createJob();
        $plan = [
            ['code' => '4'], ['code' => '5'],
            ['code' => '14.1', 'supplementaryCodes' => ['14.2', '14.3'], 'reference' => 'Ca 1', 'minutes' => 0],
            ['code' => '15.2'], ['code' => '22.2'], ['code' => '23.1'],
        ];
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 1])
            ->assertOk()->assertJsonPath('jobRevision', 2);
        $this->requestProject('open', compact('job'))->assertOk()->assertJsonPath('check.plan.2.supplementaryCodes', ['14.2', '14.3'])
            ->assertJsonPath('check.plan.2.minutes', 0)->assertJsonPath('check.plan.2.reference', 'Ca 1');
        $this->requestProject('home')->assertJsonPath('jobs.0.planCount', 6);
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 1])->assertConflict();
        $audit = $this->requestProject('audit')->assertOk()->json('rows');
        $this->assertCount(1, array_filter($audit, fn ($log) => $log['op'] === 'savePlan'));
    }

    public function test_invalid_selection_rejects_the_whole_batch_on_save_and_calculation(): void
    {
        $job = $this->createJob();
        foreach (['savePlan', 'calculate'] as $op) {
            foreach ([['14.1'], ['15.2'], ['14.2', '14.2'], ['missing'], ['14.2', []], '14.2', null] as $codes) {
                $plan = [['code' => '4'], ['code' => '14.1', 'supplementaryCodes' => $codes]];
                $this->requestProject($op, compact('job', 'plan') + ['revision' => 1])->assertUnprocessable();
            }
            $plan = [['code' => '14.1'], ['code' => '14.2']];
            $this->requestProject($op, compact('job', 'plan') + ['revision' => 1])->assertUnprocessable();
        }
        $this->requestProject('open', compact('job'))->assertJsonPath('job.revision', 1)->assertJsonCount(0, 'check.plan');
    }

    public function test_old_clients_keep_supplements_and_must_not_silently_drop_an_entire_factor(): void
    {
        $job = $this->createJob();
        $main = ['code' => '14.1'];
        $full = $main + ['supplementaryCodes' => ['14.2']];
        $this->requestProject('savePlan', compact('job') + ['revision' => 1, 'plan' => [$full]])->assertOk();
        $this->requestProject('savePlan', compact('job') + ['revision' => 2, 'plan' => [$main]])->assertOk();
        $this->requestProject('calculate', compact('job') + ['revision' => 3, 'plan' => [$main]])->assertOk();
        $this->requestProject('open', compact('job'))->assertJsonPath('check.plan.0.supplementaryCodes', ['14.2']);
        foreach (['savePlan', 'calculate'] as $op) {
            $this->requestProject($op, compact('job') + ['revision' => 4, 'plan' => []])->assertConflict();
            $this->requestProject($op, compact('job') + ['revision' => 4, 'plan' => [['code' => '14.2']]])->assertConflict();
        }
        $this->requestProject('savePlan', compact('job') + ['revision' => 4, 'plan' => [$main + ['supplementaryCodes' => []]]])->assertOk();
        $this->requestProject('open', compact('job'))->assertJsonPath('check.plan.0.supplementaryCodes', []);
    }

    public function test_rule_refresh_and_cloning_preserve_selections_but_exclude_source_data(): void
    {
        $job = $this->createJob();
        $selection = ['code' => '14.1', 'supplementaryCodes' => ['14.2'], 'limit' => 120, 'reference' => 'Biên bản'];
        $plan = [$selection + ['minutes' => 0, 'reason' => 'Ca có tiếp xúc']];
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 1])->assertOk();
        $this->requestProject('applyRules', compact('job') + ['revision' => 2, 'projectRevision' => 2])->assertOk();
        $this->requestProject('open', compact('job'))->assertJsonPath('check.plan.0.supplementaryCodes', ['14.2'])
            ->assertJsonPath('check.plan.0.minutes', 0);
        $this->project = $this->requestProject('clone', ['source' => $this->project, 'name' => 'Năm sau'])->assertOk()->json('id');
        $this->requestProject('home', ['withOpen' => true])->assertOk()
            ->assertJsonPath('detail.check.plan.0.supplementaryCodes', ['14.2'])
            ->assertJsonPath('detail.check.plan.0.reference', 'Biên bản')
            ->assertJsonMissingPath('detail.check.plan.0.minutes')->assertJsonMissingPath('detail.check.plan.0.reason');
    }

    public function test_field_task_receives_only_the_indicator_roles_from_the_plan(): void
    {
        $job = $this->createJob();
        $this->requestProject('workers', compact('job') + ['revision' => 1, 'rows' => $this->roster()])->assertOk();
        $worker = $this->requestProject('open', compact('job'))->json('workers.0.id');
        $plan = [['code' => '14.1', 'worker' => $worker, 'supplementaryCodes' => ['14.2'], 'reason' => 'Ca 1']];
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 2])->assertOk();
        $this->requestProject('task', compact('job', 'worker'))->assertOk()
            ->assertJsonPath('plan', [['code' => '14.1', 'supplementaryCodes' => ['14.2']]])
            ->assertJsonMissingPath('job.result');
    }

    public function test_applying_modified_rules_requires_review_of_both_main_and_supplementary_codes(): void
    {
        $job = $this->createJob();
        $plan = [['code' => '14.1', 'supplementaryCodes' => ['14.2']]];
        $this->requestProject('savePlan', compact('job', 'plan') + ['revision' => 1])->assertOk();
        $rule = $this->requestProject('home')->json('project.rules')['14.2'];
        $rule['version'] = '2026.2';
        $this->requestProject('rule', compact('rule') + ['revision' => 2])->assertOk();
        $sync = compact('job') + ['revision' => 2, 'projectRevision' => 3];
        $this->requestProject('applyRules', $sync)->assertConflict();
        $this->requestProject('applyRules', $sync + ['reviewedCodes' => ['14.1']])->assertConflict();
        $this->requestProject('applyRules', $sync + ['reviewedCodes' => ['14.2']])->assertOk();
        $this->requestProject('open', compact('job'))->assertJsonPath('check.plan', $plan);
    }

    public static function planRoles(): array
    {
        return [['manager', true], ['reviewer', true], ['viewer', false], ['surveyor', false], ['technician', false], ['approver', false]];
    }

    #[DataProvider('planRoles')]
    public function test_livewire_enforces_copy_permissions_and_revisions(string $role, bool $allowed): void
    {
        $source = $this->createJob();
        $job = $this->createJob(2);
        $this->requestProject('savePlan', ['job' => $source, 'revision' => 1, 'plan' => [['code' => '4']]])->assertOk();
        $user = User::create(['username' => 'test_'.$role, 'full_name' => 'Test', 'role' => 'staff', 'is_active' => true, 'password_hash' => 'local-test-111']);
        $this->requestProject('member', ['username' => $user->username, 'role' => $role, 'revision' => 3])->assertOk();
        PortalSession::start($user);
        $component = Livewire::test(Workspace::class);
        $body = ['project' => $this->project, 'job' => $job, 'sourceJob' => $source, 'revision' => 1, 'sourceRevision' => 2, 'codes' => ['4']];
        if (! $allowed) {
            foreach (['previewPlanCopy', 'copyPlan'] as $op) {
                $component->call('project', compact('op') + $body)->assertReturned(['status' => 403, 'error' => 'Bạn không có quyền thực hiện thao tác này trong dự án.']);
            }

            return;
        }
        $component->call('project', ['op' => 'copyPlan', 'sourceRevision' => 1] + $body)
            ->assertReturned(['status' => 409, 'error' => 'Nghề nguồn đã thay đổi. Xem lại phương án trước khi sao chép.']);
        $component->call('project', ['op' => 'copyPlan', 'sourceJob' => 99999] + $body)
            ->assertReturned(['status' => 404, 'error' => 'Không tìm thấy dữ liệu trong phạm vi được cấp.']);
        $component->call('project', ['op' => 'copyPlan'] + $body)->assertReturned(['data' => ['jobRevision' => 2]]);
        $component->call('project', ['op' => 'copyPlan'] + $body)
            ->assertReturned(['status' => 409, 'error' => 'Dữ liệu đã thay đổi. Xem bản mới trước khi lưu lại.']);
        $this->requestProject('audit')->assertJsonPath('rows.0.op', 'copyPlan');
    }

    public function test_plan_copy_preview_shows_structure_without_sources_and_does_not_write(): void
    {
        $source = $this->createJob();
        $target = $this->createJob(2);
        $this->requestProject('workers', ['job' => $source, 'revision' => 1, 'rows' => $this->roster()])->assertOk();
        $worker = $this->requestProject('open', ['job' => $source])->json('workers.0.id');
        $plan = [['code' => '14.1', 'supplementaryCodes' => ['14.2'], 'limit' => 120, 'reference' => 'Quy định',
            'worker' => $worker, 'minutes' => 90, 'reason' => 'Căn cứ cá nhân'], ['code' => '4']];
        $this->requestProject('savePlan', ['job' => $source, 'revision' => 2, 'plan' => $plan])->assertOk();
        $this->requestProject('previewPlanCopy', ['job' => $target, 'revision' => 1, 'sourceJob' => $source])
            ->assertOk()->assertJsonPath('sourceRevision', 3)->assertJsonCount(2, 'rows')
            ->assertJsonPath('rows.0.code', '14.1')->assertJsonPath('rows.0.status', 'ready')
            ->assertJsonPath('rows.0.supplementaryCodes', ['14.2'])
            ->assertJsonPath('rows.0.limit', 120)->assertJsonPath('rows.0.reference', 'Quy định')
            ->assertJsonMissingPath('rows.0.worker')->assertJsonMissingPath('rows.0.minutes')
            ->assertJsonMissingPath('rows.0.reason')->assertJsonMissingPath('workers')
            ->assertJsonMissingPath('job.result');
        $this->requestProject('open', ['job' => $target])->assertJsonPath('job.revision', 1)->assertJsonPath('check.plan', []);
    }

    public function test_plan_copy_skips_occupied_factors_and_compares_supplementary_rules_on_the_two_jobs(): void
    {
        $source = $this->createJob();
        $plan = [['code' => '14.1'], ['code' => '15.1', 'supplementaryCodes' => ['15.2']], ['code' => '5']];
        $this->requestProject('savePlan', ['job' => $source, 'revision' => 1, 'plan' => $plan])->assertOk();
        $rule = $this->requestProject('home')->json('project.rules')['15.2'];
        $before = $rule['version'];
        $rule['version'] = '2026.2';
        $this->requestProject('rule', compact('rule') + ['revision' => 2])->assertOk();
        $target = $this->createJob(3);
        $this->requestProject('savePlan', ['job' => $target, 'revision' => 1, 'plan' => [['code' => '14.2']]])->assertOk();
        $this->requestProject('previewPlanCopy', ['job' => $target, 'sourceJob' => $source, 'revision' => 2])
            ->assertOk()->assertJsonPath('rows.0.status', 'duplicate')->assertJsonPath('rows.0.targetCode', '14.2')
            ->assertJsonPath('rows.1.status', 'changed')
            ->assertJsonPath('rows.1.changes', [['code' => '15.2', 'from' => $before, 'to' => '2026.2']])
            ->assertJsonPath('rows.2.status', 'ready');
    }

    public function test_plan_copy_appends_only_confirmed_structure_in_source_order_and_logs_once(): void
    {
        $source = $this->createJob();
        $job = $this->createJob(2);
        $sourcePlan = [
            ['code' => '4'], ['code' => '14.1', 'supplementaryCodes' => ['14.2'], 'limit' => 120,
                'reference' => 'QĐ', 'minutes' => 375, 'reason' => 'Nguồn cũ'], ['code' => '15.1'], ['code' => '23.1'],
        ];
        $existing = ['code' => '5', 'minutes' => 0, 'reason' => 'Giữ nguyên'];
        $this->requestProject('savePlan', ['job' => $source, 'revision' => 1, 'plan' => $sourcePlan])->assertOk();
        $this->requestProject('savePlan', compact('job') + ['revision' => 1, 'plan' => [$existing]])->assertOk();
        $copy = compact('job') + ['revision' => 2, 'sourceJob' => $source, 'sourceRevision' => 2,
            'codes' => ['23.1', '14.1'], 'plan' => [['code' => '4', 'minutes' => 77]]];
        $this->requestProject('copyPlan', $copy)->assertOk()->assertJsonPath('jobRevision', 3);
        $this->requestProject('copyPlan', $copy)->assertConflict();
        $this->requestProject('open', compact('job'))->assertJsonPath('check.plan', [
            $existing, ['code' => '14.1', 'supplementaryCodes' => ['14.2'], 'limit' => 120, 'reference' => 'QĐ'], ['code' => '23.1'],
        ])->assertJsonPath('job.state', 'draft');
        $this->requestProject('open', ['job' => $source])->assertJsonPath('job.revision', 2)
            ->assertJsonPath('check.plan.1.reason', 'Nguồn cũ');
        $rows = $this->requestProject('audit')->json('rows');
        $this->assertCount(1, array_filter($rows, fn ($row) => $row['op'] === 'copyPlan'));
        $this->assertSame($job, $rows[0]['job']);
        $this->requestProject('detail', ['id' => $rows[0]['id']])->assertJsonPath('data.sourceJob', $source)
            ->assertJsonPath('data.sourceRevision', 2)->assertJsonPath('data.added.0.code', '14.1')
            ->assertJsonMissingPath('data.added.0.reason');
    }

    public function test_plan_copy_rejects_other_projects_stale_sources_and_invalid_batches_without_partial_writes(): void
    {
        $source = $this->createJob();
        $job = $this->createJob(2);
        $foreign = $this->postJson('/api/v1/occupation', ['op' => 'create', 'company' => 'A', 'agency' => 'B', 'name' => 'Kỳ 2'])->json('id');
        $outside = $this->postJson('/api/v1/occupation', [
            'op' => 'job', 'project' => $foreign, 'revision' => 1, 'name' => 'Ngoài dự án', 'factory' => 'A',
            'department' => 'B', 'site' => 'C', 'population' => 1, 'margin' => 0, 'basis' => 'Toàn bộ',
        ])->assertOk()->json('id');
        $plan = [['code' => '4'], ['code' => '14.1', 'supplementaryCodes' => ['14.2']], ['code' => '5']];
        $this->requestProject('savePlan', ['job' => $source, 'revision' => 1, 'plan' => $plan])->assertOk();
        $this->requestProject('savePlan', compact('job') + ['revision' => 1, 'plan' => [['code' => '14.2']]])->assertOk();
        $copy = compact('job') + ['revision' => 2, 'sourceJob' => $source, 'sourceRevision' => 2, 'codes' => ['4']];
        foreach (['previewPlanCopy', 'copyPlan'] as $op) {
            $this->requestProject($op, ['sourceJob' => $job] + $copy)->assertUnprocessable();
            $this->requestProject($op, ['sourceJob' => $outside] + $copy)->assertNotFound();
            $this->requestProject($op, ['revision' => 1] + $copy)->assertConflict();
        }
        foreach ([[], ['4', '4'], ['4', '14.1'], ['4', '14.2'], ['5', 'not-in-plan'], [['4']], '4'] as $codes) {
            $this->requestProject('copyPlan', compact('codes') + $copy)->assertUnprocessable();
        }
        $this->requestProject('savePlan', ['job' => $source, 'revision' => 2, 'planVersion' => 2, 'plan' => [['code' => '5']]])->assertOk();
        $this->requestProject('copyPlan', $copy)->assertConflict();
        $this->requestProject('open', compact('job'))->assertJsonPath('job.revision', 2)->assertJsonPath('check.plan', [['code' => '14.2']]);
    }

    public function test_approved_reports_preserve_original_measurements_scores_and_identity(): void
    {
        $job = $this->createJob();
        $this->requestProject('workers', compact('job') + ['revision' => 1, 'rows' => $this->roster()])->assertOk();
        $worker = $this->requestProject('open', compact('job'))->json('workers.0.id');
        $payload = ['answers' => [
            '12.1' => ['value' => '73,5', 'note' => 'QA'],
            '15.2' => ['value' => 5, 'end' => '4,5'],
        ]];
        $result = [
            'identity' => ['project' => ['company' => 'Công ty cũ', 'agency' => 'Cơ quan cũ'], 'projectCode' => 'OLD'],
            'required' => 2, 'errors' => [], 'sum' => 12, 'mean' => 2, 'level' => 'II',
            'lines' => array_map(fn ($code) => [
                'code' => $code, 'worker' => $worker, 'value' => 73.5, 'base' => 2, 'score' => 2,
            ], ['12.1', '11', '13', '14.1', '21.2', '22.2']),
        ];
        $result['lines'][] = ['code' => '4', 'excluded' => true, 'score' => 0];
        DB::table('occ_surveys')->where('worker', $worker)->update(['payload' => json_encode($payload), 'done' => 1]);
        DB::table('occ_jobs')->where('id', $job)->update(['state' => 'approved', 'result' => json_encode($result)]);
        $locked = DB::table('occ_jobs')->find($job);
        $this->requestProject('expertPropose', compact('job') + ['revision' => $locked->revision])->assertConflict();
        $this->assertEquals($locked, DB::table('occ_jobs')->find($job));

        $survey = $this->requestProject('survey', compact('job', 'worker'))->assertOk()->json();
        $this->assertSame($payload, $survey['worker']['payload']);
        $this->assertSame(2, $survey['inspection']['answers']['12.1']['base']);
        $page = $this->requestProject('reportPage', compact('job') + ['revision' => 2])->assertOk()->json('rows.0');
        $this->assertSame(2, $page['inspection']['answers']['12.1']['base']);
        $this->assertSame('recorded', $page['inspection']['answers']['15.2']['status']);
        $this->assertSame($payload, $page['payload']);
        $this->requestProject('home')->assertJsonPath('jobs.0.counted', 6);
        $this->requestProject('projectReport', ['approvedOnly' => true])->assertOk()
            ->assertJsonPath('jobs.0.identity.project.company', 'Công ty cũ');
        $this->requestProject('calculate', compact('job') + ['revision' => 2])->assertConflict();
        $this->requestProject('open', compact('job'))->assertOk()
            ->assertJsonPath('job.revision', 2)->assertJsonPath('job.result', $result);
    }

    public function test_correction_keeps_the_locked_job_and_records_source_revision_and_basis(): void
    {
        $job = $this->createJob();
        DB::table('occ_jobs')->where('id', $job)->update(['state' => 'approved', 'revision' => 7]);
        $original = DB::table('occ_jobs')->find($job);
        $request = ['job' => $job, 'site' => 'Hiệu chỉnh 01', 'correction' => true];
        $this->requestProject('forkJob', $request)->assertUnprocessable();
        $basis = 'BB-07 đối chiếu số đo cuối ca';
        $copy = $this->requestProject('forkJob', $request + compact('basis'))->assertOk()->json('id');
        $this->requestProject('open', ['job' => $copy])->assertOk()
            ->assertJsonPath('job.state', 'draft')
            ->assertJsonPath('check.origin.fromJob', $job)
            ->assertJsonPath('check.origin.fromRevision', 7)
            ->assertJsonPath('check.origin.basis', $basis)
            ->assertJsonPath('check.origin.by', 'project_admin');
        $this->assertEquals($original, DB::table('occ_jobs')->find($job));
        $log = DB::table('occ_audit')->where('job', $copy)->where('op', 'forkJob')->value('payload');
        $this->assertSame($basis, json_decode($log, true)['basis']);
    }

    public function test_project_report_fields_and_full_project_word_payload_persist_and_filter(): void
    {
        $job = $this->createJob();
        $projectRev = (int) $this->requestProject('home')->json('project.revision');

        $this->requestProject('editProject', [
            'revision' => $projectRev,
            'company' => 'Công ty TNHH Kim Thành',
            'name' => 'Kỳ 2026',
            'agency' => 'CÔNG TY TNHH DỊCH VỤ VÀ KỸ THUẬT MÔI TRƯỜNG BẢO CHÂU',
            'report_number' => '25/PLLD - BCE',
            'company_rep' => 'Ông TRẦN TÍN THÂM',
            'company_rep_title' => 'Giám đốc',
            'company_address' => '107/1, Tỉnh lộ 830, Bến Lức, Tây Ninh',
            'survey_dates' => '13/11/2026',
            'agency_rep' => 'Ông NGUYỄN VĂN THÀNH',
            'agency_rep_title' => 'Giám đốc',
            'agency_address' => '180/40 Nguyễn Hữu Cảnh, TP.HCM',
            'agency_phone' => '0915 549 148',
        ])->assertOk();

        $this->requestProject('editJob', [
            'job' => $job,
            'revision' => 1,
            'population' => 10,
            'margin' => 10,
            'basis' => 'Toàn bộ',
            'description' => '- Vận hành đầu máy tạo sóng.',
            'characteristics' => 'Đứng vận hành máy ca 8 giờ.',
        ])->assertOk();

        $this->requestProject('projectReport')
            ->assertOk()
            ->assertJsonPath('project.report_number', '25/PLLD - BCE')
            ->assertJsonPath('project.company_rep', 'Ông TRẦN TÍN THÂM')
            ->assertJsonPath('project.survey_dates', '13/11/2026')
            ->assertJsonPath('jobs.0.job.description', '- Vận hành đầu máy tạo sóng.')
            ->assertJsonPath('jobs.0.job.characteristics', 'Đứng vận hành máy ca 8 giờ.');

        $this->requestProject('projectReport', ['approvedOnly' => true])
            ->assertOk()
            ->assertJsonCount(0, 'jobs');

        $clonedId = $this->postJson('/api/v1/occupation', [
            'op' => 'clone',
            'source' => $this->project,
            'name' => 'Kỳ 2027',
        ])->assertOk()->json('id');

        $this->postJson('/api/v1/occupation', ['op' => 'projectReport', 'project' => $clonedId])
            ->assertOk()
            ->assertJsonPath('project.company_rep', 'Ông TRẦN TÍN THÂM')
            ->assertJsonPath('jobs.0.job.description', '- Vận hành đầu máy tạo sóng.')
            ->assertJsonPath('jobs.0.job.characteristics', 'Đứng vận hành máy ca 8 giờ.');
    }

    public function test_group_c_device_is_verified_and_attached_to_group_c_survey_answer(): void
    {
        $job = $this->createJob();
        $this->requestProject('workers', ['job' => $job, 'revision' => 1, 'rows' => [$this->roster()[0]]])->assertOk();
        $worker = (int) $this->requestProject('open', compact('job'))->assertOk()->json('workers.0.id');
        $device = [
            'name' => 'Thước đo góc',
            'code' => 'TBC1',
            'group' => 'C',
            'status' => 'Đạt hiệu chuẩn',
            'serial' => 'SNC1',
            'certificate' => 'HCC1',
            'calibratedOn' => '2026-01-01',
            'calibrationDate' => '2026-12-31',
        ];
        $this->requestProject('sharedCatalog', ['sub' => 'devices', 'devices' => [$device], 'revision' => 0])->assertOk();

        $this->requestProject('save', [
            'job' => $job,
            'worker' => $worker,
            'revision' => 0,
            'done' => false,
            'form' => [
                'times' => ['2026-04-01T08:00', '2026-04-01T10:00', '2026-04-01T12:00'],
                'note' => 'Khảo sát nhóm C',
                'answers' => [
                    '21.2' => ['value' => 10, 'deviceCode' => 'TBC1'],
                ],
            ],
        ])->assertOk();

        $saved = $this->requestProject('survey', ['job' => $job, 'worker' => $worker])
            ->assertOk()
            ->json('worker.payload.answers');
        $this->assertSame('TBC1', $saved['21.2']['deviceCode'] ?? null);
        $this->assertSame('SNC1', $saved['21.2']['device']['serial'] ?? null);
    }
}
