<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <link rel="icon" href="{{ asset('logo.png') }}">
    <title>{{ ($queue ?? false) ? 'Việc của tôi' : 'Quản lý dự án' }} · PLLĐ-BC</title>
    @vite('resources/css/projects.css')
    @livewireStyles
</head>
<body class="plld-directory">
<header><div class="wrap bar"><a href="{{ route('workspace') }}"><img src="{{ asset('logo.png') }}" width="36" height="36" alt="Môi Trường Bảo Châu"> <span><b>MÔI TRƯỜNG BẢO CHÂU</b><span class="brand-sub"> · Phần mềm phân loại lao động</span></span></a>
    <nav><a href="/?page=tasks" @if($queue ?? false) aria-current="page" @endif>Việc của tôi</a><a href="/?page=projects" @unless($queue ?? false) aria-current="page" @endunless>Dự án</a><a href="/">Không gian làm việc</a>@can('admin')<a href="/admin">Quản trị kỹ thuật</a>@endcan</nav>
    <form method="POST" action="{{ route('logout') }}">@csrf<button type="submit">Đăng xuất</button></form>
</div></header>
<main class="wrap portal">
    @if($queue ?? false)
        <livewire:survey-queue />
    @else
        <livewire:project-directory />
    @endif
</main>
@livewireScripts
</body>
</html>
