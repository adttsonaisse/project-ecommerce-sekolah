<?php

namespace App\Services;

use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Events\OrderMessageSent;
use App\Events\OrderMessagesRead;
use App\Models\Order;
use App\Models\OrderConversation;
use App\Models\OrderItem;
use App\Models\OrderMessage;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class OrderChatService
{
    public function unreadCountFor(User $user): int
    {
        return (int) OrderMessage::query()
            ->whereNull('read_at')
            ->where('sender_id', '!=', $user->id)
            ->whereHas('conversation', fn ($query) => $query
                ->where(fn ($mine) => $mine->where('buyer_id', $user->id)->whereNull('buyer_muted_at'))
                ->orWhere(fn ($mine) => $mine->where('seller_id', $user->id)->whereNull('seller_muted_at')))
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

    public function sendMessage(OrderConversation $conversation, User $sender, string $body, ?string $photoPath = null): OrderMessage
    {
        $now = Carbon::instance(now());

        $message = OrderMessage::query()->create([
            'conversation_id' => $conversation->id,
            'sender_id' => $sender->id,
            'body' => $body,
            'photo_path' => $photoPath,
        ]);

        // Writing again reopens a chat that was marked as done.
        $conversation->forceFill(['last_message_at' => $now, 'resolved_at' => null])->save();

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
            muted: $recipient !== null && $conversation->isMutedFor($recipient),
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
            'order:id,code,status,payment_method,payment_status,pickup_method,pickup_location',
            'order.items:id,order_id,product_id,product_name,variant_name,quantity,subtotal,status',
            'order.items.product:id,seller_id,image',
            'buyer:id,name,class_id,avatar_path',
            'buyer.schoolClass:id,name',
            'seller:id,name,avatar_path',
            'latestMessage.sender:id,name',
        ]);

        $isBuyerViewer = $viewer->id === $conversation->buyer_id;
        $counterpart = $isBuyerViewer ? $conversation->seller : $conversation->buyer;
        $counterpartRole = $isBuyerViewer ? 'Penjual' : 'Pembeli';

        $sellerOrderItems = $conversation->order->items
            ->filter(fn (OrderItem $item): bool => $item->product->seller_id === $conversation->seller_id);
        $sellerItems = $sellerOrderItems->map(fn (OrderItem $item): string => $item->displayName())->values();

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
                'avatar' => $counterpart->avatarUrl(),
                'role' => $counterpartRole,
                'class' => $isBuyerViewer ? null : $conversation->buyer->schoolClass?->name,
            ],
            'muted' => $conversation->isMutedFor($viewer),
            'resolved' => $conversation->resolved_at !== null,
            'items_summary' => $itemsSummary,
            'items_count' => $sellerOrderItems->count(),
            'items' => array_values($sellerOrderItems
                ->map(fn (OrderItem $item): array => [
                    'name' => $item->displayName(),
                    'quantity' => $item->quantity,
                ])
                ->all()),
            'first_item_image' => $sellerOrderItems->first()?->product?->image,
            'item_status_codes' => $sellerOrderItems
                ->map(fn (OrderItem $item): string => $item->status->value)
                ->values()
                ->all(),
            'order_total' => (int) $sellerOrderItems
                ->reject(fn (OrderItem $item): bool => $item->status === OrderItemStatus::Cancelled)
                ->sum('subtotal'),
            'order_payment' => [
                'method' => $conversation->order->payment_method->label(),
                'status' => $conversation->order->payment_status->label(),
                'paid' => $conversation->order->payment_status === PaymentStatus::Paid,
            ],
            'order_pickup' => $conversation->order->pickup_method,
            'order_pickup_location' => $conversation->order->pickup_location,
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
            'photo' => $message->photoUrl(),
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

    /**
     * Read-only context about the other participant, scoped to this
     * buyer-seller pair: order count, paid spend, usual pickup, top items.
     *
     * @return array{orders: int, spent: int, usual_pickup: string|null, favourites: array<int, array{name: string, quantity: int}>}
     */
    public function counterpartProfile(OrderConversation $conversation): array
    {
        $pairItems = DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->where('orders.user_id', $conversation->buyer_id)
            ->where('products.seller_id', $conversation->seller_id);

        $usualPickup = (clone $pairItems)
            ->groupBy('orders.pickup_method')
            ->selectRaw('orders.pickup_method, COUNT(DISTINCT orders.id) as total')
            ->orderByDesc('total')
            ->value('orders.pickup_method');

        return [
            'orders' => (int) (clone $pairItems)->distinct()->count('orders.id'),
            'spent' => (int) (clone $pairItems)
                ->where('order_items.payment_status', PaymentStatus::Paid->value)
                ->sum('order_items.subtotal'),
            'usual_pickup' => is_string($usualPickup) ? $usualPickup : null,
            'favourites' => (clone $pairItems)
                ->where('order_items.status', '!=', OrderItemStatus::Cancelled->value)
                ->groupBy('order_items.product_name')
                ->selectRaw('order_items.product_name as name, SUM(order_items.quantity) as quantity')
                ->orderByDesc('quantity')
                ->limit(3)
                ->get()
                ->map(fn (object $row): array => [
                    'name' => (string) $row->name,
                    'quantity' => (int) $row->quantity,
                ])
                ->all(),
        ];
    }
}
