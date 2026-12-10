<?php

namespace App\Support;

use App\Enums\ProductSalesMethod;
use App\Enums\StockMovementSource;
use App\Enums\UpJurusanConsignmentStatus;
use App\Models\OrderItem;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanStockMovement;

/** Which UP Jurusan handles an order item. */
class PicketScope
{
    /**
     * @return list<int>
     */
    public static function unitIds(OrderItem $item): array
    {
        $item->loadMissing('product');

        if ($item->product->sales_method !== ProductSalesMethod::UpJurusan) {
            return [];
        }

        $productId = (int) $item->product_id;

        // The unit whose stock was sold, so delivery fees do not count.
        $movements = UpJurusanStockMovement::query()
            ->with(['consignment:id,up_jurusan_id', 'product:id,up_jurusan_id,seller_id'])
            ->where('order_id', $item->order_id)
            ->where(fn ($query) => $query
                ->whereNull('source')
                ->orWhere('source', '!=', StockMovementSource::DeliveryFee->value))
            ->where(fn ($query) => $query
                ->where('product_id', $productId)
                ->orWhereHas('consignment', fn ($consignment) => $consignment->where('product_id', $productId)))
            ->get();

        if ($movements->isNotEmpty()) {
            $ids = $movements->map(fn (UpJurusanStockMovement $movement): ?int => $movement->consignment->up_jurusan_id
                ?? ($movement->product?->seller_id === null ? $movement->product?->up_jurusan_id : null));
        } elseif ($item->product->seller_id === null) {
            $ids = collect([$item->product->up_jurusan_id]);
        } else {
            // Nothing left the shelf yet, such as a pre-order.
            $ids = UpJurusanConsignment::query()
                ->where('product_id', $productId)
                ->whereNotIn('status', [
                    UpJurusanConsignmentStatus::Rejected,
                    UpJurusanConsignmentStatus::Cancelled,
                ])
                ->pluck('up_jurusan_id');
        }

        return array_values($ids->filter()->map(fn ($id): int => (int) $id)->unique()->all());
    }
}
