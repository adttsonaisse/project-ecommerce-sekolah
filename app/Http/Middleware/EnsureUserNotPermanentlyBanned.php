<?php

namespace App\Http\Middleware;

use App\Enums\SanctionStatus;
use App\Enums\SanctionType;
use App\Enums\UserRole;
use App\Models\Sanction;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserNotPermanentlyBanned
{
    /**
     * Terminate any existing session for users under an active PermanentBan.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null || ! in_array($user->role, [UserRole::Buyer, UserRole::Seller], true)) {
            return $next($request);
        }

        $isPermanentlyBanned = Sanction::query()
            ->where('user_id', $user->id)
            ->where('type', SanctionType::PermanentBan->value)
            ->where('status', SanctionStatus::Active->value)
            ->where(fn ($query) => $query
                ->whereNull('starts_at')
                ->orWhere('starts_at', '<=', now()))
            ->where(fn ($query) => $query
                ->whereNull('ends_at')
                ->orWhere('ends_at', '>', now()))
            ->exists();

        if ($isPermanentlyBanned) {
            Auth::guard('web')->logout();

            if ($request->hasSession()) {
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return to_route('login')->withErrors([
                'email' => 'Akun Anda telah diblokir permanen oleh admin.',
            ]);
        }

        return $next($request);
    }
}
