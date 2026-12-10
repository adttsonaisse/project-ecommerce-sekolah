<?php

namespace App\Models;

use Database\Factories\OrderMessageFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $conversation_id
 * @property int $sender_id
 * @property string $body
 * @property string|null $photo_path
 * @property Carbon|null $read_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property OrderConversation $conversation
 * @property User $sender
 */
#[Fillable(['conversation_id', 'sender_id', 'body', 'photo_path', 'read_at'])]
class OrderMessage extends Model
{
    /** @use HasFactory<OrderMessageFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'read_at' => 'datetime',
        ];
    }

    public function photoUrl(): ?string
    {
        return $this->photo_path === null
            ? null
            : route('chats.messages.photo', [$this->conversation_id, $this->id], absolute: false);
    }

    /**
     * @return BelongsTo<OrderConversation, $this>
     */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(OrderConversation::class, 'conversation_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
