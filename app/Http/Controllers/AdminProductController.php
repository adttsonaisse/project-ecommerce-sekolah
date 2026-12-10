<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\ProductStatus;
use App\Enums\ReviewStatus;
use App\Models\Category;
use App\Models\Product;
use App\Services\ProductExportService;
use App\Support\TableDownload;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminProductController extends Controller
{
    private const array EXPORT_COLUMNS = [
        'name' => 'Nama',
        'seller' => 'Penjual',
        'category' => 'Kategori',
        'price' => 'Harga',
        'stock' => 'Stok',
        'sold' => 'Terjual',
        'rating' => 'Rating',
        'status' => 'Status',
    ];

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
                'sold_quantity' => (int) ($product->getAttribute('sold_quantity') ?? 0),
                'revenue' => (int) ($product->getAttribute('revenue') ?? 0),
                'rating' => [
                    'average' => round((float) ($product->getAttribute('review_avg') ?? 0), 1),
                    'count' => (int) ($product->getAttribute('review_count') ?? 0),
                ],
                'description' => $product->description,
                'image' => $product->image,
                'rejection_reason' => $product->rejection_reason,
                'created_at' => $product->created_at?->toIso8601String(),
                'updated_at' => $product->updated_at?->toIso8601String(),
                'owner_type' => $product->seller ? 'seller' : 'up_jurusan',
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

        /** @var array{format?: string|null, columns?: list<string>|null} $options */
        $options = $request->validate([
            'format' => ['nullable', 'in:xlsx,csv'],
            'columns' => ['nullable', 'array'],
            'columns.*' => [Rule::in(array_keys(self::EXPORT_COLUMNS))],
        ]);
        $products = $this->filteredProductsQuery($validated)
            ->selectRaw(Product::REAL_STOCK_SQL.' as real_stock')
            ->latest()
            ->get();

        if (isset($options['columns'])) {
            // Keep the listed order whatever order the browser sent.
            $columns = array_values(array_intersect(array_keys(self::EXPORT_COLUMNS), $options['columns']));

            return TableDownload::make(
                'export-produk-admin',
                $options['format'] ?? 'xlsx',
                array_map(fn (string $column): string => self::EXPORT_COLUMNS[$column], $columns),
                array_values($products->map(fn (Product $product): array => array_map(
                    fn (string $column): int|float|string|null => $this->exportCell($product, $column),
                    $columns,
                ))->all()),
            );
        }

        $spreadsheet = $exportService->buildForAdmin($products);
        $filename = 'export-produk-admin-'.now()->format('Y-m-d').'.xlsx';

        return $exportService->streamResponse($spreadsheet, $filename);
    }

    private function exportCell(Product $product, string $column): int|float|string|null
    {
        $stock = $product->getAttribute('real_stock');
        $rating = $product->getAttribute('review_avg');

        return match ($column) {
            'name' => $product->name,
            'seller' => $product->seller !== null ? $product->seller->name : $product->upJurusan?->name,
            'category' => $product->category->name,
            'price' => $product->price,
            'stock' => is_numeric($stock) ? (int) $stock : $product->stock,
            'sold' => (int) ($product->getAttribute('sold_quantity') ?? 0),
            'rating' => is_numeric($rating) ? round((float) $rating, 1) : null,
            'status' => $product->status->label(),
            default => null,
        };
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
            ->withCount('orderItems')
            ->withCount(['reviews as review_count' => fn (Builder $q) => $q->where('status', ReviewStatus::Approved)])
            ->withAvg(['reviews as review_avg' => fn (Builder $q) => $q->where('status', ReviewStatus::Approved)], 'rating')
            ->withSum(['orderItems as sold_quantity' => fn (Builder $q) => $q->where('order_items.status', OrderItemStatus::Completed)], 'quantity')
            ->withSum(['orderItems as revenue' => fn (Builder $q) => $q->where('order_items.status', OrderItemStatus::Completed)], 'subtotal');

        if ($search = $validated['q'] ?? null) {
            $escaped = addcslashes($search, '%_\\');
            $query->where(function ($q) use ($escaped) {
                $q->where('name', 'like', "%{$escaped}%")
                    ->orWhere('slug', 'like', "%{$escaped}%")
                    ->orWhereHas('seller', fn ($seller) => $seller->where('name', 'like', "%{$escaped}%"))
                    ->orWhereHas('upJurusan', fn ($upJurusan) => $upJurusan->where('name', 'like', "%{$escaped}%"));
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
