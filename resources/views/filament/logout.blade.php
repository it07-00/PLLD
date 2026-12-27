<div style="display:flex;align-items:center;gap:0.5rem">
    <x-filament::button tag="a" href="/" color="primary" icon="heroicon-o-arrow-uturn-left" outlined>
        Không gian làm việc
    </x-filament::button>
    <form method="POST" action="{{ route('logout') }}">
        @csrf
        <x-filament::button type="submit" color="gray" icon="heroicon-o-arrow-right-on-rectangle" outlined>
            Đăng xuất
        </x-filament::button>
    </form>
</div>
