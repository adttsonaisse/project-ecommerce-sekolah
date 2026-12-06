<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Models\Category;
use App\Models\Product;
use App\Services\ProductExportService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminProductController extends Controller
{
    public function index(Request $request): Response
    {
        $validated = $this->validateFilters($request);
        $query = $this->filteredProductsQuery($validated);

        $products = $query->latest()->paginate(10)->withQueryString();

        /** @var LengthAwarePaginator<int, Product> $products */

        return Inertia::render('admin/products/index', [
            'products' => $products->through(fn (Product $product) => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'price' => $product->price,
                'stock' => $product->stock,
                'order_items_count' => $product->order_items_count,
                'status' => [
                    'code' => $product->status->value,
                    'label' => $product->status->label(),
                ],
                'seller' => $product->seller ? [
                    'id' => $product->seller->id,
                    'name' => $product->seller->name,
                    'email' => $product->seller->email,
                ] : [
                    'id' => $product->upJurusan->id,
                    'name' => $product->upJurusan->name,
                    'email' => 'UP Jurusan',
                ],
                'category' => [
                    'id' => $product->category->id,
                    'name' => $product->category->name,
                    'slug' => $product->category->slug,
                ],
            ]),
            'categories' => Category::query()
                ->orderBy('name')
                ->get(['id', 'name', 'slug'])
                ->map(fn (Category $category) => [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                ])
                ->all(),
            'statuses' => collect(ProductStatus::cases())
                ->map(fn (ProductStatus $status) => [
                    'code' => $status->value,
                    'name' => $status->label(),
                ])
                ->all(),
            'filters' => [
                'q' => $validated['q'] ?? '',
                'status' => $validated['status'] ?? '',
                'category_id' => $validated['category_id'] ?? '',
            ],
        ]);
    }

    public function export(Request $request, ProductExportService $exportService): StreamedResponse
    {
        $validated = $this->validateFilters($request);
        $products = $this->filteredProductsQuery($validated)
            ->selectRaw(Product::REAL_STOCK_SQL.' as real_stock')
            ->latest()
            ->get();

        $spreadsheet = $exportService->buildForAdmin($products);
        $filename = 'export-produk-admin-'.now()->format('Y-m-d').'.xlsx';

        return $exportService->streamResponse($spreadsheet, $filename);
    }

    /**
     * @return array{q?: string|null, status?: string|null, category_id?: int|string|null, page?: int|string|null}
     */
    private function validateFilters(Request $request): array
    {
        /** @var array{q?: string|null, status?: string|null, category_id?: int|string|null, page?: int|string|null} $validated */
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::enum(ProductStatus::class)],
            'category_id' => ['nullable', 'integer', Rule::exists('categories', 'id')],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        return $validated;
    }

    /**
     * @param  array{q?: string|null, status?: string|null, category_id?: int|string|null}  $validated
     * @return Builder<Product>
     */
    private function filteredProductsQuery(array $validated): Builder
    {
        $query = Product::query()
            ->select('products.*')
            ->with(['category:id,name,slug', 'seller:id,name,email', 'upJurusan:id,name'])
            ->withCount('orderItems');

        if ($search = $validated['q'] ?? null) {
            $escaped = addcslashes($search, '%_\\');
            $query->where(function ($q) use ($escaped) {
                $q->where('name', 'like', "%{$escaped}%")
                    ->orWhere('slug', 'like', "%{$escaped}%")
                    ->orWhereHas('seller', fn ($seller) => $seller->where('name', 'like', "%{$escaped}%"));
            });
        }

        if ($status = $validated['status'] ?? null) {
            $query->where('status', $status);
        }

        if ($categoryId = $validated['category_id'] ?? null) {
            $query->where('category_id', $categoryId);
        }

        return $query;
    }
}
