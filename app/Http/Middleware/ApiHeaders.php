<?php

namespace App\Http\Middleware;

class ApiHeaders
{
    public function handle($request, \Closure $next)
    {
        $response = $next($request);
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }
}
