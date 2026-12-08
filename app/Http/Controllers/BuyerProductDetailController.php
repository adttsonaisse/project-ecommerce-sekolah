<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\ProductStatus;
use App\Enums\ReviewStatus;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use App\Support\ProductVariantSelection;
use App\Support\SellerSanctionService;
use App\Traits\OwnerPayloadHelper;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BuyerProductDetailController extends Controller
{
    use OwnerPayloadHelper;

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
            ->with('user:id,name')
            ->latest()
            ->limit(10)
            ->get()
            ->map(fn (Review $review): array => [
                'user_name' => $review->user->name,
                'rating' => (int) $review->rating,
                'comment' => $review->comment,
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
            'product' => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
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
     * @return array{id: int|null, name: string|null, type: string|null}
     */
    private function detailOwnerPayload(Product $product): array
    {
        return $this->buyerOwnerPayload($product);
    }
}
