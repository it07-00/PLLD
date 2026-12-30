<div>
    @php $labels=['draft'=>'Đang thu thập','calculated'=>'Đã tính','confirmed'=>'Đã xác nhận','approved'=>'Đã phê duyệt']; @endphp
    <div class="bar">
        @unless($embedded)<div><small>ĐIỀU KIỆN LAO ĐỘNG</small><h1>Quản lý dự án</h1></div>@endunless
        @if($business)<button wire:click="$set('business','')">{{ $business }} ×</button>@endif
        @php $target=['collect'=>2,'review'=>6,'reports'=>9][$mode]??0; @endphp
        @if($target)<p>Chọn “Xem nghề” để mở đúng nơi đánh giá.</p>@else
        @can('admin')<button class="primary" wire:click="$toggle('creating')">{{ $creating ? 'Đóng' : '+ Tạo dự án' }}</button>@endcan
        @endif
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
                  <a class="primary" href="{{ route('workspace',['project'=>$project->id,'step'=>$target]) }}">{{ ['collect'=>'Thu thập','review'=>'Kiểm tra','reports'=>'Báo cáo'][$mode]??'Mở dự án' }}</a>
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
                    <div><b>{{ $job->name }}</b>{{ $job->factory }} / {{ $job->department }} / {{ $job->site }}
                        <small>{{ $job->done }} / {{ $job->workers_count }} phiếu hoàn tất</small>
                        <progress aria-label="Tiến độ nghề" value="{{ $job->done }}" max="{{ max(1,$job->workers_count) }}"></progress>
                    </div>
                    <span class="pill {{ $job->state==='approved'?'done':($job->state==='calculated'?'info':'draft') }}">{{ $labels[$job->state] }}</span>
                    @php
                        $left=$job->workers_count-$job->done;
                        $step=match(true) {
                            $mode==='reports'=>9, $mode==='collect'=>2,
                            in_array($job->state,['confirmed','calculated'])=>8,
                            $job->state==='approved'=>9, $left>0 || !$job->workers_count=>2,
                            default=>6,
                        };
                    @endphp
                    <a class="secondary" href="{{ route('workspace',['project'=>$project->id,'job'=>$job->id,'step'=>$step,'pending'=>(int)($left && $step===2)]) }}">{{ [2=>$left?'Còn '.$left.' phiếu':'Danh sách',6=>'Kiểm tra dữ liệu',8=>'Xem xét hồ sơ',9=>'Xuất báo cáo'][$step] }} →</a>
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
