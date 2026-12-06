<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\ProductFulfillmentType;
use App\Models\Category;
use App\Models\Product;
use App\Support\SellerSanctionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BuyerSearchInputController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $initialQuery = mb_substr(trim((string) $request->query('q', $request->query('search', ''))), 0, 100);
        $suspendedSellerIds = SellerSanctionService::suspendedSellerIds();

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
            ->limit(6)
            ->get()
            ->map(function (Product $product): array {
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
            })
            ->values()
            ->all();

        return Inertia::render('search/input', [
            'initialQuery' => $initialQuery,
            'popularCategories' => $popularCategories,
            'trendingProducts' => $trendingProducts,
        ]);
    }
}
