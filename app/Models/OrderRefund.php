<?php

namespace App\Models;

use App\Enums\RefundStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * A buyer getting their money back for one item.
 *
 * @property int $id
 * @property int $order_item_id
 * @property int $amount
 * @property string $reason
 * @property RefundStatus $status
 * @property string|null $response
 * @property int|null $paid_by
 * @property Carbon|null $paid_at
 * @property Carbon|null $created_at
 * @property OrderItem $orderItem
 */
#[Fillable(['order_item_id', 'amount', 'reason', 'status', 'response', 'paid_by', 'paid_at'])]
class OrderRefund extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'amount' => 'integer',
            'status' => RefundStatus::class,
            'paid_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<OrderItem, $this>
     */
    public function orderItem(): BelongsTo
    {
        return $this->belongsTo(OrderItem::class);
    }
}
