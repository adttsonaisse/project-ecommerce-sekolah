<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * One weekday of an officer's duty, every week or for one week only.
 *
 * @property int $user_id
 * @property Carbon|null $week_start
 * @property int $weekday 1 (Monday) to 5 (Friday)
 * @property string|null $starts_at
 * @property string|null $ends_at
 */
#[Fillable(['user_id', 'week_start', 'weekday', 'starts_at', 'ends_at'])]
class PicketDuty extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['week_start' => 'date:Y-m-d', 'weekday' => 'integer'];
    }

    /**
     * Hours for each weekday of a week: the week's own rows, else the
     * repeating ones. Days nobody set are null.
     *
     * @return array<int, array{off: bool, starts_at: string|null, ends_at: string|null}|null>
     */
    public static function week(int $userId, string $monday): array
    {
        $rows = self::query()
            ->where('user_id', $userId)
            ->where(fn ($query) => $query->whereNull('week_start')->orWhereDate('week_start', $monday))
            ->get();
        $week = [];

        foreach (range(1, 5) as $weekday) {
            $day = $rows->where('weekday', $weekday);
            $row = $day->first(fn (self $duty): bool => $duty->week_start !== null) ?? $day->first();

            $week[$weekday] = $row === null ? null : [
                'off' => $row->starts_at === null,
                'starts_at' => $row->starts_at,
                'ends_at' => $row->ends_at,
            ];
        }

        return $week;
    }
}
