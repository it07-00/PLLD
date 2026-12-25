<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\WorkspaceController;
use Illuminate\Support\Facades\Route;

Route::post('v1/login', [AccountController::class, 'login'])->name('api.login');
Route::get('v1/{operation}', WorkspaceController::class)->whereIn('operation', WorkspaceController::READ);
Route::post('v1/{operation}', WorkspaceController::class)->whereIn('operation', WorkspaceController::WRITE);
Route::match(['get', 'post'], 'index.php', WorkspaceController::class)->name('api.compat');
