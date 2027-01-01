<div class="queue">
    <small>KHẢO SÁT HIỆN TRƯỜNG</small>
    <h1>Việc của tôi</h1>
    @if($projects->isEmpty())
        <div class="card">Bạn chưa được phân công khảo sát. <a href="/du-an">Xem dự án của bạn</a></div>
    @else
        <div class="row scope">
            <label>Doanh nghiệp · Dự án
                <select wire:model.live.number="project">
                    @foreach($projects as $p)
                        <option value="{{ $p->id }}">{{ $p->company }} · {{ $p->name }}</option>
                    @endforeach
                </select>
            </label>
            <label>Nghề · Nơi đánh giá
                <select wire:model.live.number="job" wire:key="jobs-{{ $current?->id }}">
                    <option value="0">Tất cả nghề</option>
                    @foreach($jobs as $j)
                        <option value="{{ $j->id }}">{{ $j->name }} · {{ $j->factory }} / {{ $j->department }} / {{ $j->site }}</option>
                    @endforeach
                </select>
            </label>
            <label>Ca làm việc
                <select wire:model.live="shift" wire:key="shift-{{ $current?->id }}-{{ $job }}">
                    <option value="">Tất cả ca</option>
                    @foreach($shifts as $s)<option value="{{ $s }}">{{ $s }}</option>@endforeach
                </select>
            </label>
        </div>
        @if(!$current)
            <div role="alert">Không còn quyền khảo sát dự án này. <a href="/viec-cua-toi">Chọn lại dự án</a></div>
        @else
            <div class="row meter">
                <progress aria-label="Phiếu hoàn tất" max="{{ max(1,$counts->total) }}" value="{{ $counts->done }}"></progress>
                <b>{{ $counts->done }} / {{ $counts->total }} phiếu hoàn tất</b>
            </div>
            <section class="card roster">
                <div class="row tools">
                    <input type="search" aria-label="Tìm người" placeholder="Tìm theo tên hoặc mã người lao động" wire:model.live.debounce.300ms="query">
                    <button aria-pressed="{{ $all?'false':'true' }}" wire:click="$set('all', false)">Cần làm</button>
                    <button aria-pressed="{{ $all?'true':'false' }}" wire:click="$set('all', true)">Tất cả</button>
                </div>
                <div role="status" wire:loading class="notice">Đang cập nhật danh sách…</div>
                <div wire:loading.remove>
                @forelse($people as $w)
                    @php($view=$w->done || in_array($w->state,['approved','confirmed']))
                    <div class="person row" wire:key="worker-{{ $w->id }}">
                        <div><b>{{ $w->name }}</b><small>{{ $w->code }} · {{ $w->title }} · {{ $w->site }} · {{ $w->shift }}</small></div>
                        <span class="pill {{ $w->done?'done':($w->modified?'draft':'') }}">{{ $w->done?'Hoàn tất':($w->modified?'Đang làm':'Chưa làm') }}</span>
                        <a class="{{ !$view && $w->modified?'primary':'secondary' }}" href="{{ route('workspace',['from'=>'queue','project'=>$current->id,'job'=>$w->job,'task'=>$w->id,'scope'=>$job,'shift'=>$shift,'all'=>(int)$all,'page'=>$people->currentPage()]) }}">{{ $view?'Xem phiếu':($w->modified?'Tiếp tục':'Bắt đầu') }}</a>
                    </div>
                @empty
                    <p class="notice">{{ trim($query)!==''?'Không tìm thấy người phù hợp.':($counts->total?'Không còn phiếu cần làm trong bộ lọc này.':'Chưa có người lao động trong phạm vi đã chọn.') }}</p>
                @endforelse
                @if($people->hasPages() || $people->currentPage()>1)
                    <div class="bar notice"><button wire:click="previousPage" @disabled($people->onFirstPage())>Trước</button>
                    {{ $people->currentPage() }} / {{ $people->lastPage() }} · {{ $people->total() }} người
                    <button wire:click="nextPage" @disabled(!$people->hasMorePages())>Sau</button></div>
                @endif
                </div>
            </section>
        @endif
    @endif
</div>
