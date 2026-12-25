<div>
    @php($labels=['draft'=>'Đang thu thập','calculated'=>'Đã tính','confirmed'=>'Đã xác nhận','approved'=>'Đã phê duyệt'])
    <div class="bar">
        <div><small>ĐIỀU KIỆN LAO ĐỘNG</small><h1>Quản lý dự án</h1></div>
        @can('admin')<button class="primary" wire:click="$toggle('creating')">{{ $creating ? 'Đóng' : '+ Tạo dự án' }}</button>@endcan
    </div>
    @if($creating)
      <form wire:submit="create" class="card">
        <div class="row">
          <label>Doanh nghiệp<input required wire:model="company" maxlength="180"></label>
          <label>Tên dự án<input required wire:model="name" maxlength="180"></label>
          <label>Đơn vị đánh giá<input required wire:model="agency" maxlength="200"></label>
          <button class="primary" wire:loading.attr="disabled">Tạo và mở</button>
        </div>
        @foreach($errors->all() as $error)<p role="alert">{{ $error }}</p>@endforeach
      </form>
    @endif
    <div class="row filters">
        <input type="search" aria-label="Tìm dự án" placeholder="Tìm theo doanh nghiệp, dự án, nhà máy, bộ phận hoặc nghề" wire:model.live.debounce.350ms="query">
        <select aria-label="Tiến độ" wire:model.live="state"><option value="">Tất cả trạng thái</option>
          @foreach($labels as $key=>$label)<option value="{{ $key }}">{{ $label }}</option>@endforeach
        </select>
    </div>
    <p>{{ $projects->total() }} dự án <span wire:loading>· Đang cập nhật…</span></p>
    @forelse($projects as $project)
        <article class="card" wire:key="project-{{ $project->id }}">
            <div class="bar">
                <div><small>{{ $project->company }}</small><h2>{{ $project->name }}</h2></div>
                <div class="buttons">
                  @if($project->jobs_count)
                    <button wire:click="$set('expanded', {{ $expanded===$project->id?'null':$project->id }})">{{ $expanded===$project->id?'Thu gọn':'Xem nghề' }}</button>
                  @endif
                  <a class="primary" href="{{ route('workspace',['project'=>$project->id]) }}">Mở dự án</a>
                </div>
            </div>
            <div class="row metrics">
                <span>{{ $project->done }} / {{ $project->workers_count }} phiếu hoàn tất</span>
                <progress aria-label="Phiếu hoàn tất" max="{{ max(1,$project->workers_count) }}" value="{{ $project->done }}"></progress>
                <span>{{ $project->approved }} / {{ $project->jobs_count }} hồ sơ đã duyệt</span>
            </div>
            @if($expanded===$project->id)
                @foreach($jobs as $job)
                <div class="bar job" wire:key="job-{{ $job->id }}">
                    <div><b>{{ $job->name }}</b> · {{ $job->workers_count }} người<br><span class="job-sub">{{ $job->factory }} / {{ $job->department }} / {{ $job->site }}</span></div>
                    <span class="state-pill state-{{ $job->state }}">{{ $labels[$job->state] }}</span>
                    <a class="report-link" href="{{ route('workspace',['project'=>$project->id,'job'=>$job->id,'report'=>1]) }}">Xuất báo cáo →</a>
                </div>
                @endforeach
            @endif
        </article>
    @empty
        <div class="card">Chưa có dự án phù hợp trong phạm vi của bạn.</div>
    @endforelse
    @if($projects->hasPages())<div class="bar">
        <button wire:click="previousPage" @disabled($projects->onFirstPage())>Trước</button>
        {{ $projects->currentPage() }} / {{ $projects->lastPage() }}
        <button wire:click="nextPage" @disabled(!$projects->hasMorePages())>Sau</button>
    </div>@endif
</div>
