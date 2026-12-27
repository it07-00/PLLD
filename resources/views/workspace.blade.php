<!doctype html>
<html lang="vi">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    @livewireStyles
    <link rel="icon" href="{{ asset('logo.png') }}">
    <title>PLLĐ-BC · Môi Trường Bảo Châu</title>
    @vite('src/main.jsx')
</head>
<body>
    <div id="root" data-profile="{{ json_encode($profile) }}"></div>
    @if($profile)
        <livewire:workspace />
        @livewireScripts
    @endif
</body>
</html>
