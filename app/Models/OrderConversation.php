<?php

namespace App\Models;

use Database\Factories\OrderConversationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $order_id
 * @property int $buyer_id
 * @property int $seller_id
 * @property Carbon|null $last_message_at
 * @property Carbon|null $buyer_muted_at
 * @property Carbon|null $seller_muted_at
 * @property Carbon|null $resolved_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Order $order
 * @property User $buyer
 * @property User $seller
 * @property OrderMessage|null $latestMessage
 */
#[Fillable(['order_id', 'buyer_id', 'seller_id', 'last_message_at'])]
class OrderConversation extends Model
{
    /** @use HasFactory<OrderConversationFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'last_message_at' => 'datetime',
            'buyer_muted_at' => 'datetime',
            'seller_muted_at' => 'datetime',
            'resolved_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<Order, $this>
     */
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function buyer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'buyer_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    /**
     * @return HasMany<OrderMessage, $this>
     */
    public function messages(): HasMany
    {
        return $this->hasMany(OrderMessage::class, 'conversation_id');
    }

    /**
     * @return HasOne<OrderMessage, $this>
     */
    public function latestMessage(): HasOne
    {
        return $this->hasOne(OrderMessage::class, 'conversation_id')->latestOfMany('id');
    }

    public function involves(User $user): bool
    {
        return $this->buyer_id === $user->id || $this->seller_id === $user->id;
    }

    public function mutedColumnFor(User $user): string
    {
        return $this->buyer_id === $user->id ? 'buyer_muted_at' : 'seller_muted_at';
    }

    public function isMutedFor(User $user): bool
    {
        return $this->getAttribute($this->mutedColumnFor($user)) !== null;
    }

    public function otherParticipantId(int $userId): int
    {
        return $this->buyer_id === $userId ? $this->seller_id : $this->buyer_id;
    }
}
