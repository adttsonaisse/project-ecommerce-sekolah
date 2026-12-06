<?php

namespace App\Http\Controllers;

use App\Enums\ProductSalesMethod;
use App\Http\Requests\Seller\UpdateInventoryRequest;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SellerInventoryController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $seller */
        $seller = $request->user();

        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
            'stock' => ['nullable', Rule::in(['all', 'low', 'out'])],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $query = Product::query()
            ->withRealStock()
            ->with('category:id,name,slug')
            ->where('seller_id', $seller->id);

        if ($search = $validated['q'] ?? null) {
            $escaped = addcslashes($search, '%_\\');
            $query->where(function ($q) use ($escaped) {
                $q->where('name', 'like', "%{$escaped}%")
                    ->orWhere('slug', 'like', "%{$escaped}%");
            });
        }

        if ($stock = $validated['stock'] ?? null) {
            match ($stock) {
                'out' => $query->whereRaw(Product::REAL_STOCK_EXPRESSION.' = 0'),
                'low' => $query
                    ->whereRaw(Product::REAL_STOCK_EXPRESSION.' > 0')
                    ->whereRaw(Product::REAL_STOCK_EXPRESSION.' <= ?', [Product::LOW_STOCK_THRESHOLD]),
                default => null,
            };
        }

        $perPage = 10;

        $products = $query->latest()->paginate($perPage)->withQueryString();

        $totalProducts = Product::query()->where('seller_id', $seller->id)->count();
        $lowStockCount = Product::query()
            ->withRealStock()
            ->where('seller_id', $seller->id)
            ->whereRaw(Product::REAL_STOCK_EXPRESSION.' > 0')
            ->whereRaw(Product::REAL_STOCK_EXPRESSION.' <= ?', [Product::LOW_STOCK_THRESHOLD])
            ->count();
        $outOfStockCount = Product::query()
            ->withRealStock()
            ->where('seller_id', $seller->id)
            ->whereRaw(Product::REAL_STOCK_EXPRESSION.' = 0')
            ->count();

        return Inertia::render('seller/inventory/index', [
            'products' => $products->through(function (Product $product) {
                $realStock = (int) $product->getAttribute('real_stock');

                return [
                    'id' => $product->id,
                    'name' => $product->name,
                    'slug' => $product->slug,
                    'image' => $product->image,
                    'status' => [
                        'code' => $product->status->value,
                        'label' => $product->status->label(),
                    ],
                    'stock' => $realStock,
                    'category' => [
                        'id' => $product->category->id,
                        'name' => $product->category->name,
                        'slug' => $product->category->slug,
                    ],
                    'is_low_stock' => $realStock > 0 && $realStock <= Product::LOW_STOCK_THRESHOLD,
                    'is_out_of_stock' => $realStock === 0,
                ];
            }),
            'summary' => [
                'total' => $totalProducts,
                'low_stock' => $lowStockCount,
                'out_of_stock' => $outOfStockCount,
            ],
            'filters' => [
                'q' => $validated['q'] ?? '',
                'stock' => $validated['stock'] ?? '',
            ],
        ]);
    }

    public function update(UpdateInventoryRequest $request, Product $product): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        if ($product->seller_id !== $seller->id) {
            abort(403);
        }

        if ($product->sales_method === ProductSalesMethod::UpJurusan) {
            abort(403);
        }

        DB::transaction(function () use ($request, $product): void {
            /** @var Product $locked */
            $locked = Product::query()->lockForUpdate()->findOrFail($product->id);

            $locked->update([
                'stock' => $request->integer('stock'),
            ]);
        });

        return to_route('seller.inventory.index')
            ->with('success', 'Stok produk berhasil diperbarui.');
    }
}
