<?php

use App\Http\Controllers\AccountController;
use App\Http\Middleware\PortalAccess;
use App\Support\PortalSession;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->view('workspace', ['profile' => PortalSession::user()?->profile()])
    ->header('Cache-Control', 'private, no-store'))->name('workspace');
Route::post('/dang-nhap', [AccountController::class, 'webLogin']);
Route::post('/dang-xuat', [AccountController::class, 'webLogout'])->name('logout');
Route::view('/du-an', 'projects')->middleware(PortalAccess::class)->name('projects');
Route::view('/viec-cua-toi', 'projects', ['queue' => true])->middleware(PortalAccess::class)->name('queue');
