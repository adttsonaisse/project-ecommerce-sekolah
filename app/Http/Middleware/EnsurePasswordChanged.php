<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Accounts given a temporary password must choose their own first.
 */
class EnsurePasswordChanged
{
    private const ALLOWED = [
        'security.edit', 'user-password.update', 'logout', 'media.show',
        'password.confirm', 'password.confirm.store', 'password.confirmation',
    ];

    /**
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user()?->must_change_password !== true || $request->routeIs(...self::ALLOWED)) {
            return $next($request);
        }

        $message = 'Kata sandimu masih sementara. Buat kata sandi baru dulu.';

        if ($request->expectsJson() && ! $request->hasHeader('X-Inertia')) {
            return response()->json(['message' => $message], 403);
        }

        Inertia::flash('toast', ['type' => 'error', 'message' => $message]);

        return to_route('security.edit');
    }
}
