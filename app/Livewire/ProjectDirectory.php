<?php

namespace App\Livewire;

use App\Domain\Occupation\ProjectService;
use App\Models\Project;
use Illuminate\Database\UniqueConstraintViolationException;
use Livewire\Attributes\Locked;
use Livewire\Attributes\Url;
use Livewire\Component;
use Livewire\WithPagination;

class ProjectDirectory extends Component
{
    use WithPagination;

    #[Locked]
    public string $mode = 'projects';

    #[Locked]
    public bool $embedded = false;

    #[Url]
    public string $business = '';

    public string $query = '';

    #[Url]
    public string $state = '';

    public string $company = '';

    public string $agency = '';

    public string $name = '';

    public bool $creating = false;

    public ?int $expanded = null;

    public function updatedBusiness(): void
    {
        $this->resetPage();
    }

    public function updatedQuery(): void
    {
        $this->resetPage();
    }

    public function updatedState(): void
    {
        $this->resetPage();
    }

    public function create(ProjectService $projects): void
    {
        $this->authorize('admin');
        $data = $this->validate(['name' => 'required|string|max:180', 'company' => 'required|string|max:180', 'agency' => 'required|string|max:200'],
            ['required' => 'Vui lòng nhập đầy đủ thông tin.', 'max' => 'Nội dung quá dài.']);
        try {
            $result = $projects->execute(auth()->user(), ['op' => 'create'] + $data);
            $this->redirect(route('workspace', ['project' => $result['id']]));
        } catch (UniqueConstraintViolationException) {
            $this->addError('name', 'Dự án đã tồn tại trong doanh nghiệp.');
        } catch (\DomainException $e) {
            $this->addError('name', $e->getMessage());
        }
    }

    public function render()
    {
        $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], trim($this->query));
        $term = '%'.$escaped.'%';
        $state = $this->state;
        $visible = Project::visibleTo(auth()->user());
        if ($this->mode === 'companies') {
            $companies = $visible->selectRaw('company, COUNT(*) as total')->where('company', 'like', $term)->groupBy('company')->orderBy('company')->paginate(20);

            return view('livewire.companies', compact('companies'));
        }
        $projects = $visible->when($this->business !== '', fn ($q) => $q->where('company', $this->business))->select('id', 'name', 'company', 'agency')
            ->when(trim($this->query) !== '', fn ($q) => $q->where(fn ($q) => $q->where('company', 'like', $term)->orWhere('name', 'like', $term)
                ->orWhereHas('jobs', fn ($q) => $q->where(fn ($q) => $q->where('name', 'like', $term)->orWhere('factory', 'like', $term)->orWhere('department', 'like', $term)))))
            ->when($state, fn ($q) => $q->whereHas('jobs', fn ($q) => $q->where('state', $state)))
            ->withCount(['jobs', 'workers', 'workers as done' => fn ($q) => $q->whereHas('survey', fn ($q) => $q->where('done', true)),
                'jobs as approved' => fn ($q) => $q->where('state', 'approved')])
            ->orderByDesc('id')->paginate(12);
        $current = $projects->getCollection()->firstWhere('id', $this->expanded);
        $jobs = $current?->jobs()->select('id', 'factory', 'name', 'site', 'department', 'state')->when($state, fn ($q) => $q->where('state', $state))
            ->withCount(['workers', 'workers as done' => fn ($q) => $q->whereHas('survey', fn ($q) => $q->where('done', true))])->orderBy('name')->get();

        return view('livewire.project-directory', compact('projects', 'jobs'));
    }
}
