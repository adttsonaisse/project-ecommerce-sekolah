<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Someone reporting another person from a chat, for admins to look at.
 *
 * @property int $id
 * @property int $reporter_id
 * @property int $reported_id
 * @property int|null $order_conversation_id
 * @property string $reason
 * @property Carbon|null $closed_at
 * @property int|null $closed_by
 * @property Carbon|null $created_at
 * @property User $reporter
 * @property User $reported
 * @property OrderConversation|null $conversation
 */
#[Fillable(['reporter_id', 'reported_id', 'order_conversation_id', 'reason', 'closed_at', 'closed_by'])]
class UserReport extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['closed_at' => 'datetime'];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reporter_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function reported(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reported_id');
    }

    /**
     * @return BelongsTo<OrderConversation, $this>
     */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(OrderConversation::class, 'order_conversation_id');
    }
}
