<?php

namespace App\Support;

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\User;

/**
 * Collapses the detailed order/item statuses into the buyer-facing stages
 * used by the SmeCart UI: preparing → ready → collected (or cancelled).
 */
class BuyerOrderStage
{
    public const PREPARING = 'preparing';

    public const READY = 'ready';

    public const COLLECTED = 'collected';

    public const CANCELLED = 'cancelled';

    public static function forOrder(Order $order): string
    {
        if ($order->status === OrderStatus::Cancelled) {
            return self::CANCELLED;
        }

        if ($order->status === OrderStatus::Completed) {
            return self::COLLECTED;
        }

        $open = $order->items->reject(
            fn (OrderItem $item) => in_array($item->status, [OrderItemStatus::Cancelled, OrderItemStatus::Completed], true)
        );

        if ($open->isNotEmpty() && $open->every(
            fn (OrderItem $item) => in_array($item->status, [OrderItemStatus::Ready, OrderItemStatus::Packed, OrderItemStatus::Sent], true)
        )) {
            return self::READY;
        }

        return self::PREPARING;
    }

    /**
     * The buyer's most urgent active orders: ready first, then oldest preparing.
     *
     * @return array{total: int, orders: array<int, array{id: int, code: string, outlet: string, outlet_type: string|null, stage: string, pickup_method: string|null}>}
     */
    public static function activeSummary(User $buyer, int $limit = 2): array
    {
        $orders = Order::query()
            ->with(['items:id,order_id,product_id,status', 'items.product:id,seller_id,up_jurusan_id', 'items.product.seller:id,name', 'items.product.upJurusan:id,name'])
            ->where('user_id', $buyer->id)
            ->whereNotIn('status', [OrderStatus::Completed, OrderStatus::Cancelled])
            ->oldest()
            ->get();

        $mapped = $orders
            ->map(function (Order $order) {
                $product = $order->items->first()?->product;
                $outlet = $product?->upJurusan->name ?? $product?->seller->name ?? 'Outlet sekolah';

                return [
                    'id' => $order->id,
                    'code' => $order->code ?? "TRX-{$order->id}",
                    'outlet' => $outlet,
                    'outlet_type' => $product?->upJurusan ? 'up_jurusan' : ($product?->seller ? 'seller' : null),
                    'stage' => self::forOrder($order),
                    'pickup_method' => $order->pickup_method,
                ];
            })
            ->sortBy(fn (array $order) => $order['stage'] === self::READY ? 0 : 1)
            ->values();

        return [
            'total' => $mapped->count(),
            'orders' => $mapped->take($limit)->all(),
        ];
    }
}
