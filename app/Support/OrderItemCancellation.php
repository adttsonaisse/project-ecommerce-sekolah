<?php

namespace App\Support;

use App\Enums\BuyerViolationType;
use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\SellerViolationType;
use App\Enums\StockMovementSource;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Events\OrderItemCancelled;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderItemCancellation
{
    public const int UNPAID_EXPIRY_HOURS = 24;

    public static function cancelItem(
        OrderItem $item,
        User $actor,
        ?string $reason = null,
        bool $force = false,
        bool $isExpiry = false,
        bool $asBuyer = false,
    ): void {
        DB::transaction(function () use ($item, $actor, $reason, $force, $isExpiry, $asBuyer) {
            self::cancelItemWithinTransaction($item->id, $actor, $reason, $force, $isExpiry, $asBuyer);
        });
    }

    /**
     * Cancels a paid item whose money the buyer got back. The caller checks
     * that the item is paid and that the actor took the money.
     */
    public static function refundItem(OrderItem $item, User $actor, string $reason, bool $askedByBuyer): void
    {
        DB::transaction(function () use ($item, $actor, $reason, $askedByBuyer): void {
            self::cancelItemWithinTransaction($item->id, $actor, $reason, force: false, refund: true, blameSeller: ! $askedByBuyer);
        });
    }

    /**
     * @return array{had_in_production: bool} Classification snapshot read from
     *                                        the locked items, so callers never classify from pre-transaction state.
     */
    public static function cancelOrder(
        Order $order,
        User $actor,
        ?string $reason = null,
        bool $force = false,
        bool $clearOrderFlags = false,
        bool $asBuyer = false,
    ): array {
        return DB::transaction(function () use ($order, $actor, $reason, $force, $clearOrderFlags, $asBuyer) {
            /** @var Order $current */
            $current = Order::query()
                ->with([
                    // product columns feed prohibitedCancellationReason checks
                    // for seller/picket actors; omitting them silently breaks
                    // their authorization path.
                    'items:id,order_id,status,payment_status,product_id',
                    'items.order:id,user_id',
                    'items.product:id,seller_id,up_jurusan_id,sales_method',
                ])
                ->lockForUpdate()
                ->findOrFail($order->id);

            $cancellableItems = $current->items
                ->filter(fn (OrderItem $item) => self::prohibitedCancellationReason($item, $actor, $force, $asBuyer) === null);

            $hadInProduction = $cancellableItems
                ->contains(fn (OrderItem $item) => $item->status === OrderItemStatus::InProduction);

            $cancellableIds = $cancellableItems->pluck('id');

            if ($cancellableIds->isEmpty()) {
                $allCancelled = $current->items
                    ->every(fn (OrderItem $item) => $item->status === OrderItemStatus::Cancelled);

                throw ValidationException::withMessages([
                    'order' => $allCancelled
                        ? 'Pesanan ini sudah dibatalkan.'
                        : 'Tidak ada item yang dapat dibatalkan.',
                ]);
            }

            foreach ($cancellableIds as $itemId) {
                self::cancelItemWithinTransaction((int) $itemId, $actor, $reason, $force, isExpiry: false, asBuyer: $asBuyer);
            }

            DomainEventService::record(
                DomainEventService::AGGREGATE_ORDER,
                $current->id,
                'order_cancelled',
                $actor,
                [
                    'reason' => $reason,
                ],
            );

            if ($clearOrderFlags) {
                $current->update([
                    'requires_manual_review' => false,
                    'requires_manual_review_at' => null,
                    'stuck_detected_at' => null,
                    'stuck_reasons' => null,
                ]);
            }

            return ['had_in_production' => $hadInProduction];
        });
    }

    private static function cancelItemWithinTransaction(
        int $itemId,
        User $actor,
        ?string $reason,
        bool $force,
        bool $isExpiry = false,
        bool $asBuyer = false,
        bool $refund = false,
        bool $blameSeller = true,
    ): void {
        /** @var OrderItem $current */
        $current = OrderItem::query()
            ->with([
                'order:id,user_id,status',
                'product:id,seller_id,up_jurusan_id,sales_method,stock,fulfillment_type',
            ])
            ->lockForUpdate()
            ->findOrFail($itemId);

        if ($current->status === OrderItemStatus::Cancelled) {
            return;
        }

        if (! $refund) {
            self::assertCanCancel($current, $actor, $force, $asBuyer);
        }

        self::restock($current, $actor);

        $restoredQuantity = (int) $current->quantity;
        $previousStatus = $current->status;

        $current->update([
            'status' => OrderItemStatus::Cancelled,
            'payment_status' => $refund ? PaymentStatus::Refunded : $current->payment_status,
            'cancelled_at' => now(),
            'cancelled_by' => $actor->id,
            'cancel_reason' => $reason,
        ]);

        DomainEventService::record(
            DomainEventService::AGGREGATE_ORDER_ITEM,
            $current->id,
            $isExpiry ? 'order_expired' : 'order_item_cancelled',
            $actor,
            [
                'reason' => $reason,
                'restored_quantity' => $restoredQuantity,
            ],
        );

        DomainEventService::record(
            DomainEventService::AGGREGATE_ORDER_ITEM,
            $current->id,
            'restock_completed',
            $actor,
            [
                'reason' => $reason,
                'restored_quantity' => $restoredQuantity,
            ],
        );

        if ($isExpiry) {
            BuyerSanctionService::recordViolation(
                (int) $current->order->user_id,
                BuyerViolationType::UnpaidExpired,
                order: $current->order,
                description: 'Pesanan tidak dibayar sampai batas waktu '.self::UNPAID_EXPIRY_HOURS.' jam',
            );
        } elseif ($blameSeller && ! $asBuyer
            && $actor->role === UserRole::Seller
            && (int) ($current->product->seller_id ?? 0) === (int) $actor->id
        ) {
            $wasInProduction = in_array($previousStatus, [
                OrderItemStatus::InProduction,
                OrderItemStatus::Ready,
            ], true);

            SellerSanctionService::recordViolation(
                (int) $actor->id,
                $wasInProduction ? SellerViolationType::CancelAfterProduction : SellerViolationType::ExcessiveCancel,
                order: $current->order,
                description: $wasInProduction
                    ? 'Pesanan dibatalkan setelah produksi dimulai'
                    : 'Pesanan dibatalkan oleh penjual',
            );
        }

        OrderPaymentSync::sync($current->order);
        OrderSettlementService::sync($current->order->fresh(['items']));

        $itemIdVal = $current->id;
        $orderIdVal = $current->order_id;
        $productName = $current->product_name;
        $sellerId = (int) ($current->product->seller_id ?? 0);
        $buyerId = (int) $current->order->user_id;
        $actorId = $actor->id;
        $actorRole = $actor->role->value;

        DB::afterCommit(static function () use (
            $itemIdVal,
            $orderIdVal,
            $productName,
            $sellerId,
            $buyerId,
            $actorId,
            $actorRole,
            $reason,
            $isExpiry,
        ): void {
            OrderItemCancelled::dispatch(
                orderItemId: $itemIdVal,
                orderId: $orderIdVal,
                productName: $productName,
                sellerId: $sellerId,
                buyerId: $buyerId,
                actorId: $actorId,
                actorRole: $actorRole,
                reason: $reason,
                isExpiry: $isExpiry,
            );
        });

        $order = $current->order->fresh(['items']);
        if ($order->items->every(fn (OrderItem $orderItem) => $orderItem->status === OrderItemStatus::Cancelled)) {
            $order->update([
                'cancelled_at' => now(),
                'cancelled_by' => $actor->id,
                'cancel_reason' => $reason,
            ]);

            DeliveryFeeService::reverseForOrder($order, $actor);
        }
    }

    public static function assertCanCancel(OrderItem $item, User $actor, bool $force = false, bool $asBuyer = false): void
    {
        $prohibitedReason = self::prohibitedCancellationReason($item, $actor, $force, $asBuyer);

        if ($prohibitedReason !== null) {
            throw ValidationException::withMessages([
                'order' => $prohibitedReason,
            ]);
        }
    }

    /**
     * Single source of truth for item cancellability. Returns the message that
     * would block cancellation, or null when the item may be cancelled.
     */
    private static function prohibitedCancellationReason(OrderItem $item, User $actor, bool $force, bool $asBuyer = false): ?string
    {
        if ($item->status === OrderItemStatus::Cancelled) {
            return 'Item pesanan sudah dibatalkan.';
        }

        if ($item->status === OrderItemStatus::Completed) {
            return 'Item yang sudah selesai tidak dapat dibatalkan.';
        }

        if ($item->payment_status === PaymentStatus::Paid) {
            return 'Item yang sudah lunas tidak dapat dibatalkan.';
        }

        if ($force) {
            return $actor->role === UserRole::Admin
                ? null
                : 'Hanya admin yang dapat memaksa pembatalan item ini.';
        }

        if ($asBuyer) {
            return self::buyerProhibitedCancellationReason($item, $actor);
        }

        return match ($actor->role) {
            UserRole::Buyer => self::buyerProhibitedCancellationReason($item, $actor),
            UserRole::Seller => self::sellerProhibitedCancellationReason($item, $actor),
            UserRole::PicketOfficer => self::picketProhibitedCancellationReason($item, $actor),
            UserRole::Admin => null,
            default => 'Anda tidak berwenang membatalkan item pesanan ini.',
        };
    }

    private static function buyerProhibitedCancellationReason(OrderItem $item, User $actor): ?string
    {
        if ($item->order->user_id !== $actor->id) {
            return 'Anda tidak berwenang membatalkan pesanan ini.';
        }

        if ($item->payment_status === PaymentStatus::Paid) {
            return 'Item yang sudah dibayar tidak dapat dibatalkan oleh pembeli.';
        }

        return null;
    }

    private static function sellerProhibitedCancellationReason(OrderItem $item, User $actor): ?string
    {
        if ($item->product->seller_id !== $actor->id) {
            return 'Anda tidak berwenang membatalkan item penjual lain.';
        }

        if ($item->product->usesConsignmentStock()) {
            return 'Pembatalan produk titipan dikelola oleh picket officer UP Jurusan.';
        }

        if ($item->payment_status === PaymentStatus::Paid && $item->status === OrderItemStatus::Sent) {
            return 'Item yang sudah dibayar dan dikirim hanya dapat dibatalkan oleh admin.';
        }

        return null;
    }

    private static function picketProhibitedCancellationReason(OrderItem $item, User $actor): ?string
    {
        $product = $item->product;

        if (! $product->usesConsignmentStock()) {
            return 'Picket hanya dapat membatalkan item titipan UP Jurusan.';
        }

        if ($actor->up_jurusan_id === null) {
            return 'Anda tidak berwenang membatalkan item di UP Jurusan ini.';
        }

        $assigned = $product->up_jurusan_id === $actor->up_jurusan_id
            || UpJurusanConsignment::query()
                ->where('product_id', $product->id)
                ->where('up_jurusan_id', $actor->up_jurusan_id)
                ->whereNotIn('status', [
                    UpJurusanConsignmentStatus::Rejected->value,
                    UpJurusanConsignmentStatus::Cancelled->value,
                ])
                ->exists();

        if (! $assigned) {
            return 'Anda tidak berwenang membatalkan item di UP Jurusan ini.';
        }

        return null;
    }

    public static function restock(OrderItem $item, User $actor): void
    {
        $product = Product::query()
            ->lockForUpdate()
            ->find($item->product_id);

        if ($product === null || $item->is_pre_order) {
            return;
        }

        if ($product->usesConsignmentStock()) {
            self::restockConsignment($item, $product, $actor);

            return;
        }

        $product->update([
            'stock' => $product->stock + $item->quantity,
        ]);

        if ($item->product_variant_id !== null) {
            $variant = ProductVariant::query()
                ->lockForUpdate()
                ->find($item->product_variant_id);

            $variant?->update([
                'stock' => $variant->stock + $item->quantity,
            ]);

            // Re-derive the total so a variant deleted since checkout does
            // not leave its returned units counted at product level.
            $product->syncFromVariants();
        }

        if ($product->seller_id === null && $product->up_jurusan_id !== null) {
            // One order can hold several variants of the same UP product, so
            // only this line's variant is reversed.
            $outMovements = UpJurusanStockMovement::query()
                ->where('order_id', $item->order_id)
                ->where('product_id', $product->id)
                ->where('product_variant_id', $item->product_variant_id)
                ->where('type', 'out')
                ->whereNull('reverses_movement_id')
                ->lockForUpdate()
                ->get();

            foreach ($outMovements as $movement) {
                if (self::alreadyReversed($movement)) {
                    continue;
                }

                $money = MoneyCalculationService::reverseMovementSplit($movement, (int) $movement->quantity);

                UpJurusanStockMovement::query()->create([
                    'up_jurusan_consignment_id' => null,
                    'product_id' => $product->id,
                    'product_variant_id' => $movement->product_variant_id,
                    'order_id' => $item->order_id,
                    'user_id' => $actor->id,
                    'type' => 'in',
                    'source' => StockMovementSource::Reverse,
                    'quantity' => $movement->quantity,
                    ...$money,
                    'note' => 'Restock pembatalan pesanan',
                    'reverses_movement_id' => $movement->id,
                ]);
            }
        }
    }

    private static function restockConsignment(OrderItem $item, Product $product, User $actor): void
    {
        $outMovements = UpJurusanStockMovement::query()
            ->where('order_id', $item->order_id)
            ->where('type', 'out')
            ->whereNotNull('up_jurusan_consignment_id')
            ->whereHas('consignment', fn ($q) => $q
                ->where('product_id', $product->id)
                ->where('product_variant_id', $item->product_variant_id))
            ->orderByDesc('id')
            ->lockForUpdate()
            ->get();

        $remaining = $item->quantity;

        foreach ($outMovements as $movement) {
            if ($remaining <= 0) {
                break;
            }

            if (self::alreadyReversed($movement)) {
                continue;
            }

            $restoreQty = min($remaining, $movement->quantity);

            /** @var UpJurusanConsignment $consignment */
            $consignment = UpJurusanConsignment::query()
                ->lockForUpdate()
                ->findOrFail($movement->up_jurusan_consignment_id);

            ConsignmentTransitionService::restoreSold($consignment, $restoreQty);

            $money = MoneyCalculationService::reverseMovementSplit($movement, $restoreQty);

            UpJurusanStockMovement::query()->create([
                'up_jurusan_consignment_id' => $consignment->id,
                'product_id' => null,
                'order_id' => $item->order_id,
                'user_id' => $actor->id,
                'type' => 'in',
                'source' => StockMovementSource::Reverse,
                'quantity' => $restoreQty,
                ...$money,
                'note' => 'Restock pembatalan pesanan',
                'reverses_movement_id' => $movement->id,
            ]);

            $remaining -= $restoreQty;
        }
    }

    private static function alreadyReversed(UpJurusanStockMovement $movement): bool
    {
        return UpJurusanStockMovement::query()
            ->where('reverses_movement_id', $movement->id)
            ->lockForUpdate()
            ->exists();
    }
}
