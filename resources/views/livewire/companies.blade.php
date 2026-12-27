<div>
    <div class="row"><input type="search" wire:model.live.debounce.300ms="query" aria-label="Tìm doanh nghiệp" placeholder="Tìm theo tên doanh nghiệp"></div>
    @forelse($companies as $item)
        <article class="card company">
            <div><h2>{{ $item->company }}</h2><small>{{ $item->total }} dự án</small></div>
            <a class="secondary" href="{{ url('/admin/projects').'?'.http_build_query(['business'=>$item->company]) }}">Xem dự án →</a>
        </article>
    @empty
        <p class="card">Chưa có doanh nghiệp phù hợp.</p>
    @endforelse
    @if($companies->hasPages())
        <div class="bar"><button wire:click="previousPage" @disabled($companies->onFirstPage())>Trước</button>{{ $companies->currentPage() }} / {{ $companies->lastPage() }}<button wire:click="nextPage" @disabled(!$companies->hasMorePages())>Sau</button></div>
    @endif
</div>