<?php

namespace App\Support;

use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

/**
 * A unit's weekly opening hours, in the school's time. Days the hours do
 * not list are closed; a unit without hours is always open.
 *
 * @phpstan-type Slot array{open: string, close: string}
 * @phpstan-type Week array{mon_thu: Slot|null, fri: Slot|null, sat: Slot|null, sun: Slot|null}
 */
class OpeningHours
{
    public const string TIMEZONE = 'Asia/Jakarta';

    public const array DAYS = ['mon_thu', 'fri', 'sat', 'sun'];

    private const array DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

    /**
     * @param  Week|null  $week
     */
    public static function isOpen(?array $week, ?CarbonInterface $at = null): bool
    {
        if ($week === null) {
            return true;
        }

        $at = self::local($at);
        $slot = self::slot($week, $at);
        $time = $at->format('H:i');

        return $slot !== null && $time >= $slot['open'] && $time < $slot['close'];
    }

    /**
     * "Buka lagi besok pukul 07.00."
     *
     * @param  Week  $week
     */
    public static function nextOpening(array $week, ?CarbonInterface $at = null): string
    {
        $at = self::local($at);

        for ($days = 0; $days <= 7; $days++) {
            $day = $at->copy()->addDays($days);
            $slot = self::slot($week, $day);

            if ($slot === null || ($days === 0 && $at->format('H:i') >= $slot['open'])) {
                continue;
            }

            $name = match ($days) {
                0 => 'hari ini',
                1 => 'besok',
                default => self::DAY_NAMES[$day->dayOfWeek],
            };

            return "Buka lagi {$name} pukul ".str_replace(':', '.', $slot['open']).'.';
        }

        return 'Belum ada jadwal buka.';
    }

    /**
     * @param  Week  $week
     * @return Slot|null
     */
    private static function slot(array $week, CarbonInterface $day): ?array
    {
        return match ($day->dayOfWeek) {
            0 => $week['sun'] ?? null,
            5 => $week['fri'] ?? null,
            6 => $week['sat'] ?? null,
            default => $week['mon_thu'] ?? null,
        };
    }

    private static function local(?CarbonInterface $at): Carbon
    {
        return Carbon::parse($at ?? now())->setTimezone(self::TIMEZONE);
    }
}
