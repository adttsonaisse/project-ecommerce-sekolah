<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One closed picket shift and the cash counted at the end of it.
 *
 * @property int $id
 * @property int $up_jurusan_id
 * @property int $user_id
 * @property Carbon $started_at
 * @property Carbon $ended_at
 * @property int $transactions
 * @property int $online_orders
 * @property int $expected_cash
 * @property int $counted_cash
 */
#[Fillable(['up_jurusan_id', 'user_id', 'started_at', 'ended_at', 'transactions', 'online_orders', 'expected_cash', 'counted_cash'])]
class UpJurusanShift extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'ended_at' => 'datetime',
            'transactions' => 'integer',
            'online_orders' => 'integer',
            'expected_cash' => 'integer',
            'counted_cash' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
