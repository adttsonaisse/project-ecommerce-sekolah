<?php

namespace App\Models;

use App\Enums\PreOrderStatus;
use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Events\LowStockDetected;
use App\Support\PreOrderRules;
use App\Support\SellerSanctionService;
use Database\Factories\ProductFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * @property int $id
 * @property int|null $seller_id
 * @property int|null $up_jurusan_id
 * @property int $category_id
 * @property string $name
 * @property string $slug
 * @property string $description
 * @property int $price
 * @property int|null $original_price
 * @property int $stock
 * @property string|null $variant_label
 * @property ProductSalesMethod $sales_method
 * @property ProductFulfillmentType $fulfillment_type
 * @property int|null $pre_order_estimate_days
 * @property Carbon|null $pre_order_deadline
 * @property int|null $pre_order_min_quantity
 * @property string|null $pre_order_note
 * @property ProductStatus $status
 * @property string|null $rejection_reason
 * @property string|null $image
 * @property User|null $seller
 * @property UpJurusan|null $upJurusan
 * @property Category $category
 * @property Collection<int, ProductVariant> $variants
 */
#[Fillable(['seller_id', 'up_jurusan_id', 'category_id', 'name', 'slug', 'description', 'price', 'original_price', 'stock', 'variant_label', 'sales_method', 'fulfillment_type', 'pre_order_estimate_days', 'pre_order_deadline', 'pre_order_min_quantity', 'pre_order_note', 'status', 'rejection_reason', 'image'])]
class Product extends Model
{
    public const int LOW_STOCK_THRESHOLD = 5;

    public const string REAL_STOCK_SQL = "(CASE WHEN products.sales_method = 'up_jurusan' AND products.seller_id IS NOT NULL THEN (SELECT COALESCE(SUM(received_quantity - sold_quantity), 0) FROM up_jurusan_consignments WHERE up_jurusan_consignments.product_id = products.id AND up_jurusan_consignments.status IN ('received', 'completed')) ELSE products.stock END)";

    public const string REAL_STOCK_EXPRESSION = "(CASE WHEN products.sales_method = 'up_jurusan' AND products.seller_id IS NOT NULL THEN COALESCE(consignment_stock.available, 0) ELSE products.stock END)";

    /**
     * Single source of truth for low-stock detection: re-reads real stock
     * with the same expression the seller header uses, and fires
     * LowStockDetected once the threshold is reached. Safe to call after any
     * stock-decreasing write. Pass the variant that was sold so a product
     * with variants is checked per variant: one size running out matters
     * even while the product total is still high.
     */
    public function dispatchLowStockNotificationIfReached(?ProductVariant $variant = null): void
    {
        if ($this->fulfillment_type !== ProductFulfillmentType::ReadyStock) {
            return;
        }

        if ($this->seller_id === null) {
            return;
        }

        if ($variant !== null) {
            $fresh = ProductVariant::query()->find($variant->id);

            if ($fresh === null) {
                return;
            }

            $variantStock = $fresh->availableStock($this);

            if ($variantStock > self::LOW_STOCK_THRESHOLD) {
                return;
            }

            LowStockDetected::dispatch(
                productId: $this->id,
                productName: $this->name,
                realStock: $variantStock,
                sellerId: $this->seller_id,
                variantId: $fresh->id,
                variantName: $fresh->name,
            );

            return;
        }

        $realStock = (int) static::query()
            ->whereKey($this->id)
            ->selectRaw(self::REAL_STOCK_SQL.' as real_stock')
            ->value('real_stock');

        if ($realStock > self::LOW_STOCK_THRESHOLD) {
            return;
        }

        LowStockDetected::dispatch(
            productId: $this->id,
            productName: $this->name,
            realStock: $realStock,
            sellerId: $this->seller_id,
        );
    }

    /** @use HasFactory<ProductFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price' => 'integer',
            'original_price' => 'integer',
            'stock' => 'integer',
            'sales_method' => ProductSalesMethod::class,
            'fulfillment_type' => ProductFulfillmentType::class,
            'pre_order_estimate_days' => 'integer',
            'pre_order_deadline' => 'date',
            'pre_order_min_quantity' => 'integer',
            'status' => ProductStatus::class,
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    /**
     * @return BelongsTo<UpJurusan, $this>
     */
    public function upJurusan(): BelongsTo
    {
        return $this->belongsTo(UpJurusan::class);
    }

    /**
     * @return BelongsTo<Category, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * @return HasMany<ProductVariant, $this>
     */
    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class)->orderBy('position')->orderBy('id');
    }

    public function hasVariants(): bool
    {
        if ($this->relationLoaded('variants')) {
            return $this->variants->isNotEmpty();
        }

        return $this->variants()->exists();
    }

    /**
     * Unit price of a checkout line: the variant's own price when one is
     * chosen, otherwise the product price.
     */
    public function unitPrice(?ProductVariant $variant = null): int
    {
        return $variant === null ? $this->price : $variant->price;
    }

    /**
     * Sellable stock of a checkout line (variant stock when one is chosen).
     */
    public function sellableStock(?ProductVariant $variant = null): int
    {
        return $variant?->availableStock($this) ?? $this->availableStock();
    }

    /**
     * Keep the product-level columns that catalog, sorting, visibility and
     * low-stock checks read in step with the variants: price becomes the
     * cheapest variant and (for self-held stock) stock becomes the total.
     */
    public function syncFromVariants(): void
    {
        $variants = $this->variants()->get(['id', 'price', 'stock']);

        if ($variants->isEmpty()) {
            return;
        }

        $this->update([
            'price' => (int) $variants->min('price'),
            'stock' => $this->usesConsignmentStock() ? 0 : (int) $variants->sum('stock'),
        ]);
    }

    /**
     * @return HasMany<CartItem, $this>
     */
    public function cartItems(): HasMany
    {
        return $this->hasMany(CartItem::class);
    }

    /**
     * @return HasMany<OrderItem, $this>
     */
    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    /**
     * @return HasMany<UpJurusanConsignment, $this>
     */
    public function upJurusanConsignments(): HasMany
    {
        return $this->hasMany(UpJurusanConsignment::class);
    }

    /**
     * @return HasMany<Review, $this>
     */
    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    /**
     * @return HasMany<Wishlist, $this>
     */
    public function wishlists(): HasMany
    {
        return $this->hasMany(Wishlist::class);
    }

    public function usesConsignmentStock(): bool
    {
        return $this->sales_method === ProductSalesMethod::UpJurusan && $this->seller_id !== null;
    }

    public function isPreOrder(): bool
    {
        return $this->fulfillment_type === ProductFulfillmentType::PreOrder;
    }

    /**
     * Null for non pre-order products.
     */
    public function preOrderStatus(): ?PreOrderStatus
    {
        if (! $this->isPreOrder()) {
            return null;
        }

        return PreOrderRules::status($this);
    }

    public function availableStock(): int
    {
        if (! $this->usesConsignmentStock()) {
            return $this->stock;
        }

        // Hanya konsinyasi Received/Completed yang menyumbang stok jual.
        // Pending/Approved/Rejected/Cancelled belum ada barang fisik di UP.
        if ($this->relationLoaded('upJurusanConsignments')) {
            $loaded = $this->upJurusanConsignments;
            // Eager load tanpa kolom status (mis. select lama) -> fallback query.
            $statusComplete = ! $loaded->contains(fn (UpJurusanConsignment $c) => $c->getAttribute('status') === null);

            if ($statusComplete) {
                return (int) $loaded
                    ->filter(fn (UpJurusanConsignment $c) => in_array($c->status, [
                        UpJurusanConsignmentStatus::Received,
                        UpJurusanConsignmentStatus::Completed,
                    ], true))
                    ->reduce(
                        fn (int $carry, UpJurusanConsignment $consignment): int => $carry + $consignment->received_quantity - $consignment->sold_quantity,
                        0,
                    );
            }
        }

        return (int) $this->upJurusanConsignments()
            ->whereIn('status', [
                UpJurusanConsignmentStatus::Received,
                UpJurusanConsignmentStatus::Completed,
            ])
            ->selectRaw('COALESCE(SUM(received_quantity - sold_quantity), 0) as available')
            ->value('available');
    }

    public static function realStockSql(): string
    {
        return self::REAL_STOCK_SQL;
    }

    /**
     * Owner payload used by buyer-facing catalog/detail surfaces. Priority is
     * given to the UP Jurusan (consignment/pickup owner) over the seller.
     *
     * @return array{id: int|null, name: string|null, type: string|null}
     */
    public function ownerPayload(): array
    {
        if ($this->upJurusan) {
            return [
                'id' => $this->upJurusan->id,
                'name' => $this->upJurusan->name,
                'type' => 'up_jurusan',
            ];
        }

        if ($this->seller) {
            return [
                'id' => $this->seller->id,
                'name' => $this->seller->name,
                'type' => 'seller',
            ];
        }

        return ['id' => null, 'name' => null, 'type' => null];
    }

    /**
     * Seller payload used by order/checkout/cart surfaces. Priority is given
     * to the seller over the UP Jurusan.
     *
     * @return array{id: int|null, name: string|null}
     */
    public function sellerPayload(): array
    {
        if ($this->seller) {
            return ['id' => $this->seller->id, 'name' => $this->seller->name];
        }

        if ($this->upJurusan) {
            return ['id' => $this->upJurusan->id, 'name' => $this->upJurusan->name];
        }

        return ['id' => null, 'name' => null];
    }

    /**
     * Scope that computes each product's real stock via a single left join to a
     * pre-aggregated consignment subquery, exposing it as the "real_stock" column.
     *
     * Replaces the per-row correlated subquery (REAL_STOCK_SQL) used in
     * selectRaw/whereRaw/orderByRaw so the aggregation runs once instead of once
     * per product row.
     *
     * @param  Builder<Product>  $query
     * @return Builder<Product>
     */
    public function scopeWithRealStock(Builder $query): Builder
    {
        return $query
            ->select('products.*')
            ->selectRaw(self::REAL_STOCK_EXPRESSION.' as real_stock')
            ->leftJoin(
                DB::raw("(SELECT product_id, SUM(received_quantity - sold_quantity) AS available FROM up_jurusan_consignments WHERE status IN ('received', 'completed') GROUP BY product_id) AS consignment_stock"),
                'consignment_stock.product_id',
                '=',
                'products.id',
            );
    }

    /**
     * Products that need restocking but are not fully sold out: the real
     * stock is at or below the threshold, or (for self-held stock) any one
     * variant is. Pass REAL_STOCK_SQL when the query has no withRealStock join.
     *
     * @param  Builder<Product>  $query
     * @param  literal-string  $stockExpression
     * @return Builder<Product>
     */
    public function scopeLowStock(Builder $query, string $stockExpression = self::REAL_STOCK_EXPRESSION): Builder
    {
        return $query
            ->whereRaw($stockExpression.' > 0')
            ->where(function (Builder $low) use ($stockExpression): void {
                $low->whereRaw($stockExpression.' <= ?', [self::LOW_STOCK_THRESHOLD])
                    ->orWhere(function (Builder $variantLow): void {
                        $variantLow->where('products.sales_method', '!=', ProductSalesMethod::UpJurusan->value)
                            ->whereExists(function ($exists): void {
                                $exists->select(DB::raw(1))
                                    ->from('product_variants')
                                    ->whereColumn('product_variants.product_id', 'products.id')
                                    ->where('product_variants.stock', '<=', self::LOW_STOCK_THRESHOLD);
                            });
                    });
            });
    }

    /**
     * Scope that limits products to storefront-visible items (approved, not from
     * a suspended seller, and available via ready stock, consignment stock, or pre-order).
     *
     * @param  Builder<Product>  $query
     * @param  array<int, int>|null  $suspendedSellerIds
     * @return Builder<Product>
     */
    public function scopeStorefrontVisible(Builder $query, ?array $suspendedSellerIds = null): Builder
    {
        return self::applyStorefrontVisibility($query, $suspendedSellerIds);
    }

    /**
     * Reusable storefront visibility constraint usable both on Product builders
     * and inside relation closures (whereHas / withCount).
     *
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $query
     * @param  array<int, int>|null  $suspendedSellerIds
     * @return Builder<TModel>
     */
    public static function applyStorefrontVisibility(Builder $query, ?array $suspendedSellerIds = null): Builder
    {
        $suspendedSellerIds ??= SellerSanctionService::suspendedSellerIds();

        return $query
            ->where('products.status', ProductStatus::Approved)
            ->where(fn (Builder $q) => $q
                ->whereNull('products.seller_id')
                ->orWhereNotIn('products.seller_id', $suspendedSellerIds))
            ->where(fn (Builder $q) => $q
                ->whereNull('products.seller_id')
                ->orWhereNotExists(fn ($subQuery) => $subQuery
                    ->selectRaw('1')
                    ->from('users')
                    ->whereColumn('users.id', 'products.seller_id')
                    ->whereNotNull('users.expires_at')
                    ->where('users.expires_at', '<=', now())))
            ->where(fn (Builder $q) => $q
                ->where('products.fulfillment_type', ProductFulfillmentType::PreOrder)
                ->orWhere('products.stock', '>', 0)
                ->orWhereHas('upJurusanConsignments', fn (Builder $cq) => $cq
                    ->whereIn('status', [
                        UpJurusanConsignmentStatus::Received->value,
                        UpJurusanConsignmentStatus::Completed->value,
                    ])
                    ->whereColumn('received_quantity', '>', 'sold_quantity')));
    }
}
