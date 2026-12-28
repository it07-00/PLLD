<?php

declare(strict_types=1);

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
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
}
