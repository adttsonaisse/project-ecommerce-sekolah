<?php

namespace App\Http\Controllers;

use App\Enums\ProductFulfillmentType;
use App\Enums\ReviewStatus;
use App\Models\Category;
use App\Models\Product;
use App\Support\CatalogProductPayload;
use App\Support\SellerSanctionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BuyerSearchController extends Controller
{
    private const array ALLOWED_SORTS = [
        'relevance',
        'latest',
        'best_selling',
        'price_asc',
        'price_desc',
        'rating_desc',
    ];

    public function __construct(private CatalogProductPayload $payload) {}

    public function __invoke(Request $request): Response
    {
        $search = mb_substr(trim((string) $request->query('q', $request->query('search', ''))), 0, 120);
        $category = trim((string) $request->query('category', ''));
        $category = $category === 'all' ? '' : $category;

        $rawMinPrice = $request->query('min_price');
        $rawMaxPrice = $request->query('max_price');
        $minPrice = is_numeric($rawMinPrice) && (int) $rawMinPrice > 0 ? (int) $rawMinPrice : null;
        $maxPrice = is_numeric($rawMaxPrice) && (int) $rawMaxPrice > 0 ? (int) $rawMaxPrice : null;
        if ($minPrice !== null && $maxPrice !== null && $minPrice > $maxPrice) {
            [$minPrice, $maxPrice] = [$maxPrice, $minPrice];
        }

        $rawFulfillment = trim((string) $request->query('fulfillment', ''));
        $fulfillment = in_array($rawFulfillment, [
            ProductFulfillmentType::ReadyStock->value,
            ProductFulfillmentType::PreOrder->value,
        ], true) ? $rawFulfillment : '';

        $rawMinRating = $request->query('min_rating');
        $minRating = in_array((string) $rawMinRating, ['3', '4'], true) ? (int) $rawMinRating : null;

        $discount = $request->boolean('discount');

        $rawSort = trim((string) $request->query('sort', 'relevance'));
        $sort = in_array($rawSort, self::ALLOWED_SORTS, true) ? $rawSort : 'relevance';

        $user = $request->user();
        $suspendedSellerIds = SellerSanctionService::suspendedSellerIds();

        $applyKeywordSearch = function (Builder $query) use ($search): void {
            if ($search === '') {
                return;
            }

            $escaped = addcslashes($search, '%_\\');
            $query->where(function (Builder $q) use ($escaped): void {
                $q->where('products.name', 'like', "%{$escaped}%")
                    ->orWhere('products.description', 'like', "%{$escaped}%")
                    ->orWhereHas('category', fn (Builder $cq) => $cq->where('name', 'like', "%{$escaped}%"))
                    ->orWhereHas('seller', fn (Builder $sq) => $sq->where('name', 'like', "%{$escaped}%"))
                    ->orWhereHas('upJurusan', fn (Builder $uq) => $uq->where('name', 'like', "%{$escaped}%"));
            });
        };

        $productQuery = Product::query()
            ->tap(fn (Builder $q) => $this->payload->cardRelations($q, $user))
            ->storefrontVisible($suspendedSellerIds);

        $applyKeywordSearch($productQuery);

        if ($category !== '') {
            $productQuery->whereHas(
                'category',
                fn (Builder $cq) => $cq->where('slug', $category),
            );
        }

        if ($minPrice !== null) {
            $productQuery->where('products.price', '>=', $minPrice);
        }

        if ($maxPrice !== null) {
            $productQuery->where('products.price', '<=', $maxPrice);
        }

        if ($fulfillment !== '') {
            $productQuery->where('products.fulfillment_type', $fulfillment);
        }

        if ($discount) {
            $productQuery
                ->whereNotNull('products.original_price')
                ->whereColumn('products.original_price', '>', 'products.price');
        }

        if ($minRating !== null) {
            $productQuery->whereRaw(
                '(SELECT COALESCE(AVG(rating), 0) FROM reviews WHERE reviews.product_id = products.id AND reviews.status = ?) >= ?',
                [ReviewStatus::Approved->value, $minRating],
            );
        }

        match ($sort) {
            'price_asc' => $productQuery->orderBy('products.price', 'asc')->latest('products.id'),
            'price_desc' => $productQuery->orderBy('products.price', 'desc')->latest('products.id'),
            'latest' => $productQuery->latest('products.created_at')->latest('products.id'),
            'best_selling' => $productQuery->orderByRaw('COALESCE(sold_count, 0) DESC')->latest('products.id'),
            'rating_desc' => $productQuery
                ->orderByRaw('COALESCE(review_avg, 0) DESC')
                ->orderByRaw('COALESCE(review_count, 0) DESC')
                ->latest('products.id'),
            default => $search !== ''
                ? $productQuery
                    ->orderByRaw(
                        'CASE WHEN LOWER(products.name) LIKE ? THEN 0 WHEN LOWER(products.name) LIKE ? THEN 1 ELSE 2 END',
                        [mb_strtolower(addcslashes($search, '%_\\')).'%', '%'.mb_strtolower(addcslashes($search, '%_\\')).'%'],
                    )
                    ->orderByRaw('COALESCE(sold_count, 0) DESC')
                    ->latest('products.id')
                : $productQuery->orderByRaw('COALESCE(sold_count, 0) DESC')->latest('products.id'),
        };

        $products = $productQuery
            ->paginate(16)
            ->withQueryString()
            ->through(fn (Product $product): array => $this->payload->map($product, $user));

        $categories = Category::query()
            ->whereHas('products', fn (Builder $q) => Product::applyStorefrontVisibility($q, $suspendedSellerIds))
            ->withCount(['products' => function (Builder $q) use ($suspendedSellerIds, $applyKeywordSearch): void {
                Product::applyStorefrontVisibility($q, $suspendedSellerIds);
                $applyKeywordSearch($q);
            }])
            ->orderBy('name')
            ->get(['id', 'name', 'slug'])
            ->map(fn (Category $cat): array => [
                'id' => $cat->id,
                'name' => $cat->name,
                'slug' => $cat->slug,
                'products_count' => (int) ($cat->products_count ?? 0),
            ])
            ->values()
            ->all();

        $recommendedProducts = [];
        if ($products->total() === 0) {
            $recommendedProducts = Product::query()
                ->tap(fn (Builder $q) => $this->payload->cardRelations($q, $user))
                ->storefrontVisible($suspendedSellerIds)
                ->orderByRaw('COALESCE(sold_count, 0) DESC')
                ->latest('products.id')
                ->limit(4)
                ->get()
                ->map(fn (Product $product): array => $this->payload->map($product, $user))
                ->values()
                ->all();
        }

        return Inertia::render('search/index', [
            'filters' => [
                'q' => $search,
                'category' => $category,
                'min_price' => $minPrice !== null ? (string) $minPrice : '',
                'max_price' => $maxPrice !== null ? (string) $maxPrice : '',
                'fulfillment' => $fulfillment,
                'min_rating' => $minRating !== null ? (string) $minRating : '',
                'discount' => $discount,
                'sort' => $sort,
            ],
            'categories' => $categories,
            'products' => $products,
            'recommendedProducts' => $recommendedProducts,
        ]);
    }
}
