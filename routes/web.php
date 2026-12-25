<?php

use App\Http\Middleware\PortalAccess;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

Route::view('/', 'workspace')->name('workspace');
Route::post('/phien', function (Request $request) {
    $user = $request->user('sanctum');
    abort_unless($user?->is_active, 401);
    Auth::guard('web')->login($user);
    $request->session()->regenerate();
    $request->session()->put('plld_token_id', $user->currentAccessToken()->getKey());

    return response()->noContent();
});
Route::view('/du-an', 'projects')->middleware(PortalAccess::class)->name('projects');
