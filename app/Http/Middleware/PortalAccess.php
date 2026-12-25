<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class PortalAccess
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();
        $id = $request->session()->get('plld_token_id');
        if (! $user?->is_active || ! $id || ! $user->tokens()->whereKey($id)->where('expires_at', '>', now())->exists()) {
            Auth::logout();
            $request->session()->invalidate();

            return redirect('/');
        }
        $response = $next($request);
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }
}
