<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** The devices an account is signed in on (database sessions). */
class UserSessions
{
    /**
     * @return list<array{id: string, device: string, last_active: string, active: bool}>
     */
    public static function list(User $user): array
    {
        return array_values(DB::table('sessions')
            ->where('user_id', $user->id)
            ->where('last_activity', '>=', now()->subMinutes((int) config('session.lifetime'))->timestamp)
            ->orderByDesc('last_activity')
            ->get()
            ->map(fn (object $session): array => [
                // The real id would let its reader take over the session.
                'id' => substr(hash('sha256', (string) $session->id), 0, 16),
                'device' => self::device((string) $session->user_agent),
                'last_active' => Carbon::createFromTimestamp((int) $session->last_activity)->toIso8601String(),
                'active' => (int) $session->last_activity >= now()->subMinutes(5)->timestamp,
            ])
            ->all());
    }

    /**
     * Ends every session, including "remember me" sign-ins.
     */
    public static function signOut(User $user): void
    {
        $user->forceFill(['remember_token' => Str::random(60)])->save();
        DB::table('sessions')->where('user_id', $user->id)->delete();
    }

    private static function device(string $agent): string
    {
        $system = match (true) {
            str_contains($agent, 'Android') => 'Android',
            str_contains($agent, 'iPhone') => 'iPhone',
            str_contains($agent, 'iPad') => 'iPad',
            str_contains($agent, 'Windows') => 'Windows',
            str_contains($agent, 'Mac OS') => 'Mac',
            str_contains($agent, 'CrOS') => 'Chromebook',
            str_contains($agent, 'Linux') => 'Linux',
            default => 'Perangkat lain',
        };
        $browser = match (true) {
            str_contains($agent, 'Edg') => 'Edge',
            str_contains($agent, 'OPR') => 'Opera',
            str_contains($agent, 'Firefox') => 'Firefox',
            str_contains($agent, 'Chrome') => 'Chrome',
            str_contains($agent, 'Safari') => 'Safari',
            default => null,
        };

        return $browser === null ? $system : "{$system} · {$browser}";
    }
}
