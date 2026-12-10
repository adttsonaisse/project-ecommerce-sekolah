<?php

namespace App\Models;

use App\Enums\OrderItemStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use Database\Factories\OrderItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $order_id
 * @property int $product_id
 * @property int|null $product_variant_id
 * @property string $product_name
 * @property string|null $variant_name
 * @property int $price
 * @property int $quantity
 * @property int $subtotal
 * @property OrderItemStatus $status
 * @property Carbon|null $status_changed_at
 * @property PaymentStatus $payment_status
 * @property PaymentMethod $payment_method
 * @property Carbon|null $payment_confirmed_at
 * @property int|null $payment_confirmed_by
 * @property string|null $payment_rejection_reason
 * @property bool $is_pre_order
 * @property int|null $pre_order_estimate_days
 * @property Carbon|null $pre_order_deadline
 * @property int|null $pre_order_min_quantity
 * @property string|null $pre_order_note
 * @property Carbon|null $cancelled_at
 * @property int|null $cancelled_by
 * @property string|null $cancel_reason
 * @property Order $order
 * @property string|null $buyer_note
 * @property OrderRefund|null $refund
 * @property Product $product
 * @property ProductVariant|null $variant
 */
#[Fillable(['order_id', 'product_id', 'product_variant_id', 'product_name', 'variant_name', 'buyer_note', 'price', 'quantity', 'subtotal', 'status', 'status_changed_at', 'payment_status', 'payment_method', 'payment_confirmed_at', 'payment_confirmed_by', 'payment_rejection_reason', 'is_pre_order', 'pre_order_estimate_days', 'pre_order_deadline', 'pre_order_min_quantity', 'pre_order_note', 'cancelled_at', 'cancelled_by', 'cancel_reason'])]
class OrderItem extends Model
{
    /** @use HasFactory<OrderItemFactory> */
    use HasFactory;

    protected static function booted(): void
    {
        static::creating(function (OrderItem $item): void {
            $item->status_changed_at ??= Carbon::instance(now());
        });

        static::updating(function (OrderItem $item): void {
            if ($item->isDirty('status')) {
                $item->status_changed_at = Carbon::instance(now());
            }
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price' => 'integer',
            'quantity' => 'integer',
            'subtotal' => 'integer',
            'status' => OrderItemStatus::class,
            'status_changed_at' => 'datetime',
            'payment_status' => PaymentStatus::class,
            'payment_method' => PaymentMethod::class,
            'payment_confirmed_at' => 'datetime',
            'is_pre_order' => 'boolean',
            'pre_order_estimate_days' => 'integer',
            'pre_order_deadline' => 'date',
            'pre_order_min_quantity' => 'integer',
            'cancelled_at' => 'datetime',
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
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * @return BelongsTo<ProductVariant, $this>
     */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    /**
     * Product name as shown on order surfaces, e.g. "Hoodie SMK · L".
     */
    public function displayName(): string
    {
        return $this->variant_name === null || $this->variant_name === ''
            ? $this->product_name
            : "{$this->product_name} · {$this->variant_name}";
    }

    /**
     * @return HasOne<OrderRefund, $this>
     */
    public function refund(): HasOne
    {
        return $this->hasOne(OrderRefund::class);
    }
}
