<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Http\Request;

class AuthRedirect
{
    public static function path(?User $user): string
    {
        return match ($user?->role) {
            UserRole::Admin => route('dashboard', absolute: false),
            UserRole::AdminJurusan => route('admin-jurusan.dashboard', absolute: false),
            UserRole::Seller => route('seller.dashboard', absolute: false),
            UserRole::PicketOfficer => route('picket.dashboard', absolute: false),
            default => route('home', absolute: false),
        };
    }

    public static function intendedPath(Request $request): string
    {
        $fallback = self::path($request->user());
        $intended = $request->session()->pull('url.intended', $fallback);

        if (! is_string($intended) || $intended === '') {
            return $fallback;
        }

        $path = self::normalizePath($intended, $request);

        if ($path === null || ! self::isAllowedForUser($path, $request->user())) {
            return $fallback;
        }

        return $path;
    }

    private static function normalizePath(string $url, Request $request): ?string
    {
        $parts = parse_url($url);

        if ($parts === false) {
            return null;
        }

        $host = $parts['host'] ?? null;
        $port = $parts['port'] ?? null;

        if (is_string($host)) {
            $intendedHost = strtolower($host.(is_int($port) ? ':'.$port : ''));

            if ($intendedHost !== strtolower($request->getHttpHost())) {
                return null;
            }
        }

        $path = $parts['path'] ?? '/';

        if (
            ! str_starts_with($path, '/')
            || str_starts_with($path, '//')
            || str_contains($path, '\\')
            || preg_match('/[\x00-\x1F\x7F]/', $path) === 1
        ) {
            return null;
        }

        $query = $parts['query'] ?? null;

        return $path.(is_string($query) && $query !== '' ? '?'.$query : '');
    }

    private static function isAllowedForUser(string $path, ?User $user): bool
    {
        $pathOnly = parse_url($path, PHP_URL_PATH) ?: '/';

        if ($pathOnly === '/dashboard' || $pathOnly === '/admin' || str_starts_with($pathOnly, '/admin/')) {
            return $user?->role === UserRole::Admin;
        }

        if ($pathOnly === '/admin-jurusan' || str_starts_with($pathOnly, '/admin-jurusan/')) {
            return $user?->role === UserRole::AdminJurusan;
        }

        if ($pathOnly === '/seller' || str_starts_with($pathOnly, '/seller/')) {
            return $user?->role === UserRole::Seller;
        }

        if ($pathOnly === '/picket' || str_starts_with($pathOnly, '/picket/')) {
            return $user?->role === UserRole::PicketOfficer;
        }

        return true;
    }
}
