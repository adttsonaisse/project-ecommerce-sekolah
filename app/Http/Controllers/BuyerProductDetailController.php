<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\ProductStatus;
use App\Enums\ReviewStatus;
use App\Models\CartItem;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use App\Support\CatalogProductPayload;
use App\Support\ProductVariantSelection;
use App\Support\SalesAvailability;
use App\Support\SellerSanctionService;
use App\Traits\OwnerPayloadHelper;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BuyerProductDetailController extends Controller
{
    use OwnerPayloadHelper;

    public function __construct(private CatalogProductPayload $cards) {}

    public function __invoke(Request $request, Product $product): Response
    {
        abort_unless($product->status === ProductStatus::Approved, 404);
        abort_if(
            $product->seller_id !== null && SellerSanctionService::isSellerSuspended((int) $product->seller_id),
            404,
        );

        $product->load([
            'category:id,name,slug',
            'seller:id,name,expires_at',
            'upJurusan:id,name',
            'upJurusanConsignments.upJurusan:id,name',
            'variants.upJurusanConsignments',
        ]);

        abort_if(
            $product->seller !== null && $product->seller->isExpired(),
            404,
        );

        $pickupPlace = $product->upJurusanConsignments
            ->first()
            ?->upJurusan;

        // Eager aggregates: sold_count, review_summary, wishlist
        $soldCount = $product->orderItems()
            ->where('status', OrderItemStatus::Completed)
            ->sum('quantity');
        $soldCount = $soldCount > 0 ? (int) $soldCount : null;

        // Public aggregates only count approved reviews.
        $reviewCount = $product->reviews()
            ->where('status', ReviewStatus::Approved)
            ->count();
        $reviewAvg = $reviewCount > 0
            ? $product->reviews()->where('status', ReviewStatus::Approved)->avg('rating')
            : null;
        $reviewSummary = null;
        if ($reviewCount > 0 && $reviewAvg !== null) {
            $reviewSummary = [
                'average' => round((float) $reviewAvg, 1),
                'count' => $reviewCount,
            ];
        }

        $isWishlisted = false;
        if ($request->user()) {
            $isWishlisted = $product->wishlists()
                ->where('user_id', $request->user()->id)
                ->exists();
        }

        /** @var User|null $viewer */
        $viewer = $request->user();

        $myReview = null;
        $hasCompletedPurchase = false;

        if ($viewer !== null) {
            /** @var Review|null $review */
            $review = Review::query()
                ->where('product_id', $product->id)
                ->where('user_id', $viewer->id)
                ->first();

            if ($review !== null) {
                $myReview = [
                    'rating' => (int) $review->rating,
                    'comment' => $review->comment,
                    'photos' => $review->photos ?? [],
                    'is_anonymous' => $review->is_anonymous,
                    'status' => [
                        'code' => $review->status->value,
                        'label' => $review->status->label(),
                    ],
                    'rejection_reason' => $review->rejection_reason,
                ];
            }

            $hasCompletedPurchase = OrderItem::query()
                ->where('product_id', $product->id)
                ->where('status', OrderItemStatus::Completed)
                ->whereHas('order', fn ($query) => $query->where('user_id', $viewer->id))
                ->exists();
        }

        $isProductOwner = $viewer !== null
            && $product->seller_id !== null
            && (int) $product->seller_id === (int) $viewer->id;

        $canReview = $viewer !== null && ! $isProductOwner && $hasCompletedPurchase && $myReview === null;

        $reviews = Review::query()
            ->where('product_id', $product->id)
            ->where('status', ReviewStatus::Approved)
            ->with('user:id,name,avatar_path')
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn (Review $review): array => [
                'user_name' => $review->is_anonymous ? 'Pembeli anonim' : $review->user->name,
                'user_avatar' => $review->is_anonymous ? null : $review->user->avatarUrl(),
                'rating' => (int) $review->rating,
                'comment' => $review->comment,
                'photos' => $review->photoUrls(),
                'created_at' => $review->created_at?->toISOString(),
            ])
            ->values()
            ->all();

        $ratingCounts = Review::query()
            ->where('product_id', $product->id)
            ->where('status', ReviewStatus::Approved)
            ->selectRaw('rating, COUNT(*) as aggregate')
            ->groupBy('rating')
            ->pluck('aggregate', 'rating');

        $ratingDistribution = collect([5, 4, 3, 2, 1])
            ->map(fn (int $star): array => ['star' => $star, 'count' => (int) ($ratingCounts[$star] ?? 0)])
            ->all();

        $showOriginal = $product->original_price !== null && $product->original_price > $product->price;

        return Inertia::render('catalog/show', [
            // Only loaded by the "added to cart" drawer.
            'added_to_cart' => Inertia::optional(fn (): array => $this->addedToCartPayload($product, $viewer)),
            'product' => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'closed_reason' => SalesAvailability::reasonFor($product),
                'description' => $product->description,
                'price' => $product->price,
                'original_price' => $showOriginal ? $product->original_price : null,
                'stock' => $product->availableStock(),
                'variant_label' => $product->variant_label,
                'variants' => ProductVariantSelection::optionsPayload($product)['options'],
                'is_pre_order' => $product->isPreOrder(),
                'fulfillment_type' => [
                    'code' => $product->fulfillment_type->value,
                    'label' => $product->fulfillment_type->label(),
                ],
                'pre_order_estimate_days' => $product->pre_order_estimate_days,
                'pre_order_deadline' => $product->pre_order_deadline?->toDateString(),
                'pre_order_status' => $product->preOrderStatus()?->value,
                'pre_order_min_quantity' => $product->pre_order_min_quantity,
                'pre_order_note' => $product->pre_order_note,
                'image' => $product->image,
                'seller' => $product->seller ? [
                    'id' => $product->seller->id,
                    'name' => $product->seller->name,
                ] : null,
                'owner' => $this->detailOwnerPayload($product),
                'category' => [
                    'id' => $product->category->id,
                    'name' => $product->category->name,
                    'slug' => $product->category->slug,
                ],
                'pickup_place' => $pickupPlace ? [
                    'id' => $pickupPlace->id,
                    'name' => $pickupPlace->name,
                ] : null,
                'review_summary' => $reviewSummary,
                'sold_count' => $soldCount,
                'is_wishlisted' => $isWishlisted,
                'reviews' => $reviews,
                'rating_distribution' => $ratingDistribution,
                'my_review' => $myReview,
                'can_review' => $canReview,
                'has_purchased' => $hasCompletedPurchase,
            ],
        ]);
    }

    /**
     * The viewer's cart lines from this product's outlet, plus a few other
     * products from the same outlet to add along.
     *
     * @return array{items: list<array<string, mixed>>, others: list<array<string, mixed>>}
     */
    private function addedToCartPayload(Product $product, ?User $viewer): array
    {
        if ($viewer === null) {
            return ['items' => [], 'others' => []];
        }

        $sameOutlet = fn (Builder $query) => $product->up_jurusan_id !== null
            ? $query->where('up_jurusan_id', $product->up_jurusan_id)
            : $query->whereNull('up_jurusan_id')->where('seller_id', $product->seller_id);

        $items = CartItem::query()
            ->with(['product.upJurusanConsignments', 'variant.upJurusanConsignments'])
            ->where('user_id', $viewer->id)
            ->whereHas('product', $sameOutlet)
            ->latest('updated_at')
            ->get();

        $others = Product::query()
            ->tap(fn (Builder $query) => $this->cards->cardRelations($query, $viewer))
            ->storefrontVisible(SellerSanctionService::suspendedSellerIds())
            ->where($sameOutlet)
            ->whereKeyNot($product->id)
            ->whereNotIn('id', $items->pluck('product_id'))
            ->orderByDesc('sold_count')
            ->limit(12)
            ->get()
            ->filter(fn (Product $other): bool => $other->isPreOrder()
                ? $other->preOrderStatus()?->value !== 'closed'
                : $other->availableStock() > 0)
            ->take(3);

        return [
            'items' => array_values($items->map(fn (CartItem $item): array => [
                'id' => $item->id,
                'product_id' => $item->product_id,
                'variant_id' => $item->product_variant_id,
                'name' => $item->product->name,
                'variant' => $item->variant?->name,
                'image' => $item->product->image,
                'quantity' => $item->quantity,
                'unit_price' => $item->product->unitPrice($item->variant),
                'max' => $item->product->isPreOrder() ? 1000 : $item->product->sellableStock($item->variant),
            ])->all()),
            'others' => array_values($others->map(fn (Product $other): array => $this->cards->map($other, $viewer))->all()),
        ];
    }

    /**
     * @return array{id: int|null, name: string|null, type: string|null}
     */
    private function detailOwnerPayload(Product $product): array
    {
        return $this->buyerOwnerPayload($product);
    }
}
