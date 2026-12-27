<?php

namespace App\Http\Middleware;

use App\Support\PortalSession;
use Closure;
use Illuminate\Http\Request;

class PortalAccess
{
    public function handle(Request $request, Closure $next)
    {
        if (! PortalSession::user()) {
            PortalSession::end();

            return redirect('/');
        }
        $response = $next($request);
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }
}
