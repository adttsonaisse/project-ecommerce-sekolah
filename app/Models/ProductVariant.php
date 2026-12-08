<?php

namespace App\Models;

use App\Enums\UpJurusanConsignmentStatus;
use Database\Factories\ProductVariantFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $product_id
 * @property string $name
 * @property string|null $sku
 * @property int $price
 * @property int $stock
 * @property int $position
 * @property Product $product
 */
#[Fillable(['product_id', 'name', 'sku', 'price', 'stock', 'position'])]
class ProductVariant extends Model
{
    /** @use HasFactory<ProductVariantFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price' => 'integer',
            'stock' => 'integer',
            'position' => 'integer',
        ];
    }

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * @return HasMany<UpJurusanConsignment, $this>
     */
    public function upJurusanConsignments(): HasMany
    {
        return $this->hasMany(UpJurusanConsignment::class);
    }

    /**
     * @return HasMany<OrderItem, $this>
     */
    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * Sellable stock of this variant. Consignment products keep their stock
     * at the UP Jurusan, so it is the received-but-unsold quantity of this
     * variant's consignments; every other product uses the variant column.
     */
    public function availableStock(?Product $product = null): int
    {
        $product ??= $this->product;

        if (! $product->usesConsignmentStock()) {
            return $this->stock;
        }

        $sellable = [UpJurusanConsignmentStatus::Received, UpJurusanConsignmentStatus::Completed];

        if ($this->relationLoaded('upJurusanConsignments')) {
            return (int) $this->upJurusanConsignments
                ->filter(fn (UpJurusanConsignment $consignment): bool => in_array($consignment->status, $sellable, true))
                ->sum(fn (UpJurusanConsignment $consignment): int => $consignment->received_quantity - $consignment->sold_quantity);
        }

        return (int) $this->upJurusanConsignments()
            ->whereIn('status', [
                UpJurusanConsignmentStatus::Received,
                UpJurusanConsignmentStatus::Completed,
            ])
            ->selectRaw('COALESCE(SUM(received_quantity - sold_quantity), 0) as available')
            ->value('available');
    }

    /**
     * @return array{id: int, name: string, sku: string|null, price: int, stock: int}
     */
    public function payload(?Product $product = null): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'sku' => $this->sku,
            'price' => $this->price,
            'stock' => $this->availableStock($product),
        ];
    }
}
