<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property int $blocker_id
 * @property int $blocked_id
 */
#[Fillable(['blocker_id', 'blocked_id'])]
class ChatBlock extends Model
{
    /**
     * Whether either person blocked the other.
     */
    public static function between(int $first, int $second): bool
    {
        return self::query()
            ->whereIn('blocker_id', [$first, $second])
            ->whereIn('blocked_id', [$first, $second])
            ->exists();
    }

    public static function isBlocking(int $blockerId, int $blockedId): bool
    {
        return self::query()
            ->where('blocker_id', $blockerId)
            ->where('blocked_id', $blockedId)
            ->exists();
    }
}
