<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Turns an officer away from a feature the department admin switched off.
 */
class EnsurePicketAccess
{
    /**
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string $feature): Response
    {
        if ($request->user()?->hasPicketAccess($feature) === false) {
            return to_route('picket.dashboard')
                ->with('error', 'Admin jurusan tidak memberi akunmu akses ke fitur ini.');
        }

        return $next($request);
    }
}
