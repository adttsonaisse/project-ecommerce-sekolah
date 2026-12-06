<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\ProductFulfillmentType;
use App\Models\Category;
use App\Models\Product;
use App\Support\SellerSanctionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SearchSuggestionController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $query = mb_substr(trim((string) $request->query('q', '')), 0, 100);
        $suspendedSellerIds = SellerSanctionService::suspendedSellerIds();

        if ($query === '') {
            $popularCategories = Category::query()
                ->whereHas('products', fn (Builder $q) => Product::applyStorefrontVisibility($q, $suspendedSellerIds))
                ->withCount(['products' => fn (Builder $q) => Product::applyStorefrontVisibility($q, $suspendedSellerIds)])
                ->orderByDesc('products_count')
                ->orderBy('name')
                ->limit(6)
                ->get(['id', 'name', 'slug'])
                ->map(fn (Category $category): array => [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'products_count' => (int) ($category->products_count ?? 0),
                ])
                ->values()
                ->all();

            $trendingProducts = Product::query()
                ->with('category:id,name')
                ->storefrontVisible($suspendedSellerIds)
                ->withSum(['orderItems as sold_count' => fn (Builder $q) => $q->where('status', OrderItemStatus::Completed)], 'quantity')
                ->orderByRaw('COALESCE(sold_count, 0) DESC')
                ->latest('id')
                ->limit(4)
                ->get()
                ->map(fn (Product $product): array => $this->formatProduct($product))
                ->values()
                ->all();

            return response()->json([
                'query' => '',
                'keywords' => [],
                'categories' => [],
                'products' => [],
                'popular_categories' => $popularCategories,
                'trending_products' => $trendingProducts,
            ]);
        }

        $escaped = addcslashes($query, '%_\\');
        $lowerEscaped = mb_strtolower($escaped);

        $categories = Category::query()
            ->where('name', 'like', "%{$escaped}%")
            ->whereHas('products', fn (Builder $q) => Product::applyStorefrontVisibility($q, $suspendedSellerIds))
            ->orderBy('name')
            ->limit(4)
            ->get(['id', 'name', 'slug'])
            ->map(fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
            ])
            ->values()
            ->all();

        $matchedProducts = Product::query()
            ->with('category:id,name')
            ->storefrontVisible($suspendedSellerIds)
            ->withSum(['orderItems as sold_count' => fn (Builder $q) => $q->where('status', OrderItemStatus::Completed)], 'quantity')
            ->where(function (Builder $q) use ($escaped): void {
                $q->where('products.name', 'like', "%{$escaped}%")
                    ->orWhere('products.description', 'like', "%{$escaped}%")
                    ->orWhereHas('category', fn (Builder $cq) => $cq->where('name', 'like', "%{$escaped}%"));
            })
            ->orderByRaw(
                'CASE WHEN LOWER(products.name) LIKE ? THEN 0 WHEN LOWER(products.name) LIKE ? THEN 1 ELSE 2 END',
                ["{$lowerEscaped}%", "%{$lowerEscaped}%"],
            )
            ->orderByRaw('COALESCE(sold_count, 0) DESC')
            ->latest('id')
            ->limit(10)
            ->get();

        $keywords = $matchedProducts
            ->pluck('name')
            ->unique()
            ->take(6)
            ->values()
            ->all();

        $products = $matchedProducts
            ->take(5)
            ->map(fn (Product $product): array => $this->formatProduct($product))
            ->values()
            ->all();

        return response()->json([
            'query' => $query,
            'keywords' => $keywords,
            'categories' => $categories,
            'products' => $products,
            'popular_categories' => [],
            'trending_products' => [],
        ]);
    }

    /**
     * @return array{id: int, name: string, slug: string, price: int, original_price: int|null, image: string|null, is_pre_order: bool, category_name: string}
     */
    private function formatProduct(Product $product): array
    {
        $showOriginal = $product->original_price !== null && $product->original_price > $product->price;

        return [
            'id' => $product->id,
            'name' => $product->name,
            'slug' => $product->slug,
            'price' => $product->price,
            'original_price' => $showOriginal ? $product->original_price : null,
            'image' => $product->image,
            'is_pre_order' => $product->fulfillment_type === ProductFulfillmentType::PreOrder,
            'category_name' => $product->category->name,
        ];
    }
}
