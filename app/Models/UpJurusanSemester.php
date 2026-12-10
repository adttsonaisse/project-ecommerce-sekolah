<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * A closed semester of one unit, with its totals.
 *
 * @property int $id
 * @property int $up_jurusan_id
 * @property int|null $closed_by
 * @property string $name
 * @property Carbon $closed_at
 * @property array<string, int> $summary
 */
#[Fillable(['up_jurusan_id', 'closed_by', 'name', 'closed_at', 'summary'])]
class UpJurusanSemester extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['closed_at' => 'datetime', 'summary' => 'array'];
    }

    /**
     * When the running semester of a unit began.
     */
    public static function lastClosedAt(?int $upJurusanId): ?Carbon
    {
        $closedAt = $upJurusanId === null ? null : self::query()
            ->where('up_jurusan_id', $upJurusanId)
            ->max('closed_at');

        return $closedAt === null ? null : Carbon::parse($closedAt);
    }
}
