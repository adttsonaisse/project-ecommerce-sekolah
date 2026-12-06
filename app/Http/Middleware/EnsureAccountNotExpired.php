<?php

namespace App\Http\Middleware;

use App\Services\StudentExpirationService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureAccountNotExpired
{
    /**
     * Immediately log out any authenticated user whose student account has expired.
     * Uses only the in-memory User timestamp (zero extra SQL queries on active users).
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null || ! $user->isExpired()) {
            return $next($request);
        }

        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        if ($request->expectsJson()) {
            return response()->json([
                'message' => StudentExpirationService::EXPIRED_MESSAGE,
            ], 403);
        }

        return to_route('login')->withErrors([
            'email' => StudentExpirationService::EXPIRED_MESSAGE,
        ]);
    }
}
