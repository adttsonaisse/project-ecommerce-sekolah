<?php

namespace App\Models;

use App\Enums\UpJurusanConsignmentStatus;
use Database\Factories\UpJurusanConsignmentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $seller_id
 * @property int $product_id
 * @property int|null $product_variant_id
 * @property int $up_jurusan_id
 * @property int $requested_quantity
 * @property int $received_quantity
 * @property int $sold_quantity
 * @property int|null $commission_rate
 * @property UpJurusanConsignmentStatus $status
 * @property string|null $note
 * @property array{items: list<string>, message: string|null, asked_at: string}|null $change_request
 * @property User $seller
 * @property Product $product
 * @property ProductVariant|null $variant
 * @property UpJurusan $upJurusan
 */
#[Fillable(['seller_id', 'product_id', 'product_variant_id', 'up_jurusan_id', 'requested_quantity', 'received_quantity', 'sold_quantity', 'commission_rate', 'status', 'note', 'change_request'])]
class UpJurusanConsignment extends Model
{
    /** @use HasFactory<UpJurusanConsignmentFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'requested_quantity' => 'integer',
            'received_quantity' => 'integer',
            'sold_quantity' => 'integer',
            'commission_rate' => 'integer',
            'change_request' => 'array',
            'status' => UpJurusanConsignmentStatus::class,
        ];
    }

    public function statusLabel(): string
    {
        return $this->status === UpJurusanConsignmentStatus::PendingApproval && $this->change_request !== null
            ? 'Perubahan diminta'
            : $this->status->label();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * @return BelongsTo<UpJurusan, $this>
     */
    public function upJurusan(): BelongsTo
    {
        return $this->belongsTo(UpJurusan::class);
    }

    /**
     * @return BelongsTo<ProductVariant, $this>
     */
    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class, 'product_variant_id');
    }

    /**
     * Unit price of this consignment: its variant's price when it consigns
     * one variant, otherwise the product price.
     */
    public function unitPrice(): int
    {
        return $this->variant === null ? $this->product->price : $this->variant->price;
    }

    /**
     * Product name with the consigned variant, e.g. "Hoodie SMK · L".
     */
    public function displayName(): string
    {
        return $this->variant === null
            ? $this->product->name
            : "{$this->product->name} · {$this->variant->name}";
    }
}
