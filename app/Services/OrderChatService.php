<?php

namespace App\Services;

use App\Events\OrderMessageSent;
use App\Events\OrderMessagesRead;
use App\Models\Order;
use App\Models\OrderConversation;
use App\Models\OrderItem;
use App\Models\OrderMessage;
use App\Models\User;
use Illuminate\Support\Carbon;

class OrderChatService
{
    public function unreadCountFor(User $user): int
    {
        return (int) OrderMessage::query()
            ->whereNull('read_at')
            ->where('sender_id', '!=', $user->id)
            ->whereHas('conversation', fn ($query) => $query
                ->where('buyer_id', $user->id)
                ->orWhere('seller_id', $user->id))
            ->count();
    }

    public function openForOrderAndSeller(Order $order, User $seller, User $actor): OrderConversation
    {
        abort_unless($actor->id === $order->user_id || $actor->id === $seller->id, 403);

        $hasSellerItem = $order->items()
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->exists();

        abort_unless($hasSellerItem, 404);

        return OrderConversation::query()->firstOrCreate(
            [
                'order_id' => $order->id,
                'seller_id' => $seller->id,
            ],
            [
                'buyer_id' => $order->user_id,
            ],
        );
    }

    public function sendMessage(OrderConversation $conversation, User $sender, string $body): OrderMessage
    {
        $now = Carbon::instance(now());

        $message = OrderMessage::query()->create([
            'conversation_id' => $conversation->id,
            'sender_id' => $sender->id,
            'body' => $body,
        ]);

        $conversation->forceFill(['last_message_at' => $now])->save();

        $message->load('sender:id,name');
        $conversation->loadMissing('order:id,code');

        $recipientId = $conversation->otherParticipantId($sender->id);
        $recipient = User::query()->find($recipientId);
        $recipientUnreadCount = $recipient !== null ? $this->unreadCountFor($recipient) : 0;

        broadcast(new OrderMessageSent(
            message: $message,
            recipientId: $recipientId,
            orderId: $conversation->order_id,
            orderCode: $conversation->order->code ?? "TRX-{$conversation->order_id}",
            recipientUnreadCount: $recipientUnreadCount,
        ));

        return $message;
    }

    public function markAsRead(OrderConversation $conversation, User $reader): int
    {
        $readAt = Carbon::instance(now());

        $updated = OrderMessage::query()
            ->where('conversation_id', $conversation->id)
            ->where('sender_id', '!=', $reader->id)
            ->whereNull('read_at')
            ->update(['read_at' => $readAt]);

        if ($updated > 0) {
            broadcast(new OrderMessagesRead(
                conversationId: $conversation->id,
                readerId: $reader->id,
                readAt: $readAt->toIso8601String(),
            ));
        }

        return $updated;
    }

    /**
     * @return array<string, mixed>
     */
    public function serializeConversation(
        OrderConversation $conversation,
        User $viewer,
        ?int $unreadCount = null,
    ): array {
        $conversation->loadMissing([
            'order:id,code,status',
            'order.items:id,order_id,product_id,product_name',
            'order.items.product:id,seller_id',
            'buyer:id,name',
            'seller:id,name',
            'latestMessage.sender:id,name',
        ]);

        $isBuyerViewer = $viewer->id === $conversation->buyer_id;
        $counterpart = $isBuyerViewer ? $conversation->seller : $conversation->buyer;
        $counterpartRole = $isBuyerViewer ? 'Penjual' : 'Pembeli';

        $sellerItems = $conversation->order->items
            ->filter(fn (OrderItem $item): bool => $item->product->seller_id === $conversation->seller_id)
            ->pluck('product_name')
            ->values();

        $itemsSummary = match ($sellerItems->count()) {
            0 => '',
            1 => (string) $sellerItems->first(),
            2 => $sellerItems->implode(', '),
            default => ((string) $sellerItems->first()).' (+'.($sellerItems->count() - 1).' lainnya)',
        };

        $rawUnread = $conversation->getAttribute('unread_count');
        $resolvedUnread = $unreadCount ?? (is_numeric($rawUnread) ? (int) $rawUnread : 0);

        $latest = $conversation->latestMessage;

        return [
            'id' => $conversation->id,
            'order_id' => $conversation->order_id,
            'order_code' => $conversation->order->code ?? "TRX-{$conversation->order_id}",
            'order_status' => [
                'code' => $conversation->order->status->value,
                'label' => $conversation->order->status->label(),
            ],
            'order_url' => $this->orderDetailUrl($conversation, $viewer),
            'buyer_id' => $conversation->buyer_id,
            'seller_id' => $conversation->seller_id,
            'counterpart' => [
                'id' => $counterpart->id,
                'name' => $counterpart->name,
                'role' => $counterpartRole,
            ],
            'items_summary' => $itemsSummary,
            'unread_count' => $resolvedUnread,
            'last_message' => $latest !== null ? $this->serializeMessage($latest) : null,
            'last_message_at' => $conversation->last_message_at?->toIso8601String(),
            'created_at' => $conversation->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function serializeMessage(OrderMessage $message): array
    {
        $message->loadMissing('sender:id,name');

        return [
            'id' => $message->id,
            'conversation_id' => $message->conversation_id,
            'sender_id' => $message->sender_id,
            'sender_name' => $message->sender->name,
            'body' => $message->body,
            'read_at' => $message->read_at?->toIso8601String(),
            'created_at' => $message->created_at?->toIso8601String(),
        ];
    }

    private function orderDetailUrl(OrderConversation $conversation, User $viewer): string
    {
        if ($viewer->id === $conversation->buyer_id) {
            return route('orders.show', $conversation->order_id);
        }

        $firstSellerOrderItem = $conversation->order->items
            ->first(fn (OrderItem $item): bool => $item->product->seller_id === $conversation->seller_id);

        if ($firstSellerOrderItem !== null) {
            return route('seller.orders.show', $firstSellerOrderItem->id);
        }

        return route('seller.orders.index');
    }
}
