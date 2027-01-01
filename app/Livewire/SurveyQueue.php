<?php

namespace App\Livewire;

use App\Models\Project;
use Illuminate\Support\Facades\DB;
use Livewire\Attributes\Url;
use Livewire\Component;
use Livewire\WithPagination;

class SurveyQueue extends Component
{
    use WithPagination;

    #[Url]
    public int $project = 0;

    #[Url]
    public int $job = 0;

    #[Url]
    public string $shift = '';

    #[Url]
    public bool $all = false;

    public string $query = '';

    public function mount(): void
    {
        if (! $this->project) {
            $this->project = $this->assigned()->max('id') ?? 0;
        }
    }

    private function assigned()
    {
        $user = auth()->user();

        return Project::visibleTo($user)
            ->when(! $user->isAdmin(), fn ($q) => $q->whereIn('id', DB::table('occ_members')
                ->where('user_id', $user->id)->where('role', 'surveyor')->select('project')));
    }

    public function updated(string $field): void
    {
        if ($field === 'project') {
            $this->job = 0;
        }
        if (in_array($field, ['project', 'job'], true)) {
            $this->shift = '';
        }
        if (in_array($field, ['project', 'job', 'shift', 'query', 'all'], true)) {
            $this->resetPage();
        }
    }

    public function render()
    {
        $projects = $this->assigned()
            ->orderByDesc('id')->get(['id', 'company', 'name']);
        $current = $this->project ? $projects->firstWhere('id', $this->project) : $projects->first();
        $jobs = $current?->jobs()->orderBy('name')->get(['id', 'factory', 'department', 'name', 'site', 'state']) ?? collect();
        $base = DB::table('occ_workers as w')->join('occ_surveys as s', 's.worker', '=', 'w.id')
            ->join('occ_jobs as j', 'j.id', '=', 'w.job')
            ->where('w.project', $current ? $current->id : 0)->whereColumn('w.project', 'j.project')
            ->when($this->job, fn ($q) => $q->where('w.job', $this->job));
        $shifts = (clone $base)->distinct()->orderBy('w.shift')->pluck('w.shift');
        $base->when($this->shift !== '', fn ($q) => $q->where('w.shift', $this->shift));
        $counts = (clone $base)->selectRaw('COUNT(*) as total, COALESCE(SUM(s.done),0) as done')->first();
        $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], trim($this->query));
        $term = '%'.$escaped.'%';
        $people = $base->when(! $this->all, fn ($q) => $q->where('s.done', false)->whereNotIn('j.state', ['approved', 'confirmed']))
            ->when(trim($this->query) !== '', fn ($q) => $q->where(fn ($q) => $q->where('w.name', 'like', $term)->orWhere('w.code', 'like', $term)))
            ->select(['w.id', 'w.code', 'w.name', 'w.shift', 'w.job', 'j.name as title', 'j.site', 's.revision', 's.done', 's.modified', 'j.state'])
            ->orderBy('s.done')->orderByRaw('case when s.modified is not null then 0 else 1 end')
            ->orderByDesc('s.modified')->orderBy('w.id')->paginate(20);

        return view('livewire.survey-queue', compact('projects', 'current', 'jobs', 'shifts', 'counts', 'people'));
    }
}
