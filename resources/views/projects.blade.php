<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Quản lý dự án · Bảo Châu</title>
    @vite('resources/css/projects.css')
    @livewireStyles
</head>
<body>
<header><div class="wrap bar"><a href="{{ route('workspace') }}"><img src="/logo.png" width="36" height="36" alt="" style="background:#fff;padding:3px"> <span><b>Bảo Châu</b> · Phân loại lao động</span></a>
    <nav><a href="/">Về ứng dụng</a>@can('admin')<a href="/admin">Quản trị</a>@endcan</nav>
</div></header>
<main class="wrap"><livewire:project-directory /></main>
@livewireScripts
</body>
</html>
