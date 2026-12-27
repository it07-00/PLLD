<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>{{ ($queue ?? false) ? 'Việc của tôi' : 'Quản lý dự án' }} · Bảo Châu</title>
    @vite('resources/css/projects.css')
    @livewireStyles
</head>
<body class="plld-directory">
<header><div class="wrap bar"><a href="{{ route('workspace') }}"><img src="/logo.png" width="36" height="36" alt="" style="background:#fff;padding:3px"> <span><b>Bảo Châu</b> · Phân loại lao động</span></a>
    <nav><a href="/?page=tasks">Việc của tôi</a><a href="/?page=projects">Dự án</a><a href="/">Không gian làm việc</a>@can('admin')<a href="/admin">Quản trị kỹ thuật</a>@endcan</nav>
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
