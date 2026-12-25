<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Quản lý dự án · PLLĐ-BC</title>
    @vite('resources/css/projects.css')
    @livewireStyles
</head>
<body>
<header><div class="wrap bar"><a href="{{ route('workspace') }}"><img src="/logo.png" width="38" height="38" alt=""> PLLĐ-BC</a>
    <nav><a href="/">Về ứng dụng</a>@can('admin')<a href="/admin">Quản trị</a>@endcan</nav>
</div></header>
<main class="wrap"><livewire:project-directory /></main>
@livewireScripts
</body>
</html>
