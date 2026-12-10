<?php

namespace App\Events;

use App\Models\OrderMessage;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class OrderMessageSent implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly OrderMessage $message,
        public readonly int $recipientId,
        public readonly int $orderId,
        public readonly string $orderCode,
        public readonly int $recipientUnreadCount,
        public readonly bool $muted = false,
    ) {}

    /**
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        return [
            new PrivateChannel("order-chat.{$this->message->conversation_id}"),
            new PrivateChannel("user.{$this->recipientId}.chat"),
        ];
    }

    public function broadcastAs(): string
    {
        return 'order-message.sent';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'conversation_id' => $this->message->conversation_id,
            'order_id' => $this->orderId,
            'order_code' => $this->orderCode,
            'recipient_unread_count' => $this->recipientUnreadCount,
            'muted' => $this->muted,
            'message' => [
                'id' => $this->message->id,
                'conversation_id' => $this->message->conversation_id,
                'sender_id' => $this->message->sender_id,
                'sender_name' => $this->message->sender->name,
                'body' => $this->message->body,
                'photo' => $this->message->photoUrl(),
                'read_at' => $this->message->read_at?->toIso8601String(),
                'created_at' => $this->message->created_at?->toIso8601String(),
            ],
        ];
    }
}
