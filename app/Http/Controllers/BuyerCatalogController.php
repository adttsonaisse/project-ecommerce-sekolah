<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Product;
use App\Support\BuyerOrderStage;
use App\Support\CatalogProductPayload;
use App\Support\SellerSanctionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BuyerCatalogController extends Controller
{
    public function __construct(private CatalogProductPayload $payload) {}

    public function __invoke(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $category = trim((string) $request->query('category', ''));
        $category = $category === 'all' ? '' : $category;
        $user = $request->user();
        $suspendedSellerIds = SellerSanctionService::suspendedSellerIds();

        return Inertia::render('catalog/index', [
            'active_orders' => in_array($user?->role, [UserRole::Buyer, UserRole::Seller], true)
                ? BuyerOrderStage::activeSummary($user)
                : null,
            'filters' => [
                'search' => $search,
                'category' => $category,
            ],
            'categories' => Category::query()
                ->whereHas('products', fn (Builder $query) => Product::applyStorefrontVisibility($query, $suspendedSellerIds))
                ->orderBy('name')
                ->get(['id', 'name', 'slug'])
                ->map(fn (Category $category) => [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                ])
                ->all(),
            'products' => Product::query()
                ->tap(fn (Builder $q) => $this->payload->cardRelations($q, $user))
                ->storefrontVisible($suspendedSellerIds)
                ->when($search !== '', function ($query) use ($search) {
                    $escaped = addcslashes($search, '%_\\');

                    return $query->where(function ($query) use ($escaped) {
                        $query
                            ->where('name', 'like', "%{$escaped}%")
                            ->orWhere('description', 'like', "%{$escaped}%");
                    });
                })
                ->when($category !== '', fn ($query) => $query->whereHas(
                    'category',
                    fn ($query) => $query->where('slug', $category),
                ))
                ->latest()
                ->paginate(12)
                ->withQueryString()
                ->through(fn (Product $product): array => $this->payload->map($product, $user)),
        ]);
    }
}
