<form method="POST" action="{{ route('logout') }}">
    @csrf
    <x-filament::button type="submit" color="gray" icon="heroicon-o-arrow-right-on-rectangle" outlined>
        Đăng xuất
    </x-filament::button>
</form>
