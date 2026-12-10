<?php

namespace App\Http\Controllers;

use App\Enums\PaymentStatus;
use App\Enums\ProductSalesMethod;
use App\Enums\StockMovementSource;
use App\Http\Requests\Seller\UpdateInventoryRequest;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockReceipt;
use App\Models\StockReceiptItem;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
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
            ->with(['category:id,name,slug', 'variants.upJurusanConsignments'])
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
                'low' => $query->lowStock(),
                default => null,
            };
        }

        $perPage = 10;

        $products = $query->latest()->paginate($perPage)->withQueryString();

        $totalProducts = Product::query()->where('seller_id', $seller->id)->count();
        $lowStockCount = Product::query()
            ->withRealStock()
            ->where('seller_id', $seller->id)
            ->lowStock()
            ->count();
        $outOfStockCount = Product::query()
            ->withRealStock()
            ->where('seller_id', $seller->id)
            ->whereRaw(Product::REAL_STOCK_EXPRESSION.' = 0')
            ->count();

        $restockProducts = Product::query()
            ->withRealStock()
            ->where('seller_id', $seller->id)
            ->where('sales_method', '!=', ProductSalesMethod::UpJurusan)
            ->where(fn (Builder $low) => $low->lowStock()->orWhereRaw(Product::REAL_STOCK_EXPRESSION.' = 0'))
            ->orderByRaw(Product::REAL_STOCK_EXPRESSION.' asc')
            ->with('variants')
            ->limit(4)
            ->get();
        $soldPerDay = $this->soldPerDay(
            $products->getCollection()->pluck('id')->merge($restockProducts->pluck('id'))->unique()->values()->all(),
        );
        $stockValue = (int) Product::query()
            ->withRealStock()
            ->where('seller_id', $seller->id)
            ->sum(DB::raw(Product::REAL_STOCK_EXPRESSION.' * products.price'));

        return Inertia::render('seller/inventory/index', [
            'products' => $products->through(function (Product $product) use ($soldPerDay) {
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
                    'is_consigned' => $product->usesConsignmentStock(),
                    'price' => $product->price,
                    'sold_per_day' => $soldPerDay[$product->id] ?? 0.0,
                    'variant_label' => $product->variant_label,
                    'variants' => $this->variantRows($product),
                ];
            }),
            'summary' => [
                'total' => $totalProducts,
                'low_stock' => $lowStockCount,
                'out_of_stock' => $outOfStockCount,
                'stock_value' => $stockValue,
                'sold_today' => $this->soldToday($seller),
                'threshold' => Product::LOW_STOCK_THRESHOLD,
            ],
            'restock' => $restockProducts->map(function (Product $product) use ($soldPerDay): array {
                $realStock = (int) $product->getAttribute('real_stock');
                $weekly = (int) ceil(($soldPerDay[$product->id] ?? 0) * 7);
                // A variant product is restocked one variant at a time, so the
                // suggestion follows the variant that runs out first.
                $lowestVariant = $product->variants->sortBy('stock')->first();

                if ($lowestVariant !== null) {
                    return [
                        'id' => $product->id,
                        'name' => $product->name,
                        'variant_name' => $lowestVariant->name,
                        'stock' => $lowestVariant->stock,
                        'suggested' => max(Product::LOW_STOCK_THRESHOLD * 2 - $lowestVariant->stock, 1),
                        'variant_label' => $product->variant_label,
                        'variants' => $this->variantRows($product),
                    ];
                }

                return [
                    'id' => $product->id,
                    'name' => $product->name,
                    'variant_name' => null,
                    'stock' => $realStock,
                    'suggested' => max(Product::LOW_STOCK_THRESHOLD * 2 - $realStock, $weekly - $realStock, 1),
                    'variant_label' => $product->variant_label,
                    'variants' => $this->variantRows($product),
                ];
            })->all(),
            'movements' => $this->movementsToday($seller),
            // Only loaded when the "receive stock" drawer opens.
            'receiving' => Inertia::optional(fn (): array => [
                'products' => SellerStockReceiptController::receivable($seller),
                'suppliers' => StockReceipt::query()
                    ->where('seller_id', $seller->id)
                    ->whereNotNull('supplier')
                    ->distinct()
                    ->orderBy('supplier')
                    ->pluck('supplier')
                    ->all(),
            ]),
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

        if ($product->hasVariants()) {
            throw ValidationException::withMessages([
                'stock' => 'Produk ini memakai varian. Atur stok per varian.',
            ]);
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

    public function updateVariant(UpdateInventoryRequest $request, Product $product, ProductVariant $variant): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        abort_unless($product->seller_id === $seller->id, 403);
        abort_if($product->sales_method === ProductSalesMethod::UpJurusan, 403);

        DB::transaction(function () use ($request, $product, $variant): void {
            /** @var Product $locked */
            $locked = Product::query()->lockForUpdate()->findOrFail($product->id);
            $lockedVariant = ProductVariant::query()->lockForUpdate()->findOrFail($variant->id);

            $lockedVariant->update([
                'stock' => $request->integer('stock'),
            ]);

            $locked->syncFromVariants();
        });

        return to_route('seller.inventory.index')
            ->with('success', "Stok varian {$variant->name} berhasil diperbarui.");
    }

    /**
     * @return array<int, array{id: int, name: string, sku: string|null, stock: int, is_low_stock: bool, is_out_of_stock: bool}>
     */
    private function variantRows(Product $product): array
    {
        return $product->variants
            ->map(function (ProductVariant $variant) use ($product): array {
                $stock = $variant->availableStock($product);

                return [
                    'id' => $variant->id,
                    'name' => $variant->name,
                    'sku' => $variant->sku,
                    'stock' => $stock,
                    'is_low_stock' => $stock > 0 && $stock <= Product::LOW_STOCK_THRESHOLD,
                    'is_out_of_stock' => $stock === 0,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * Average units sold per day over the last 14 days (online paid + POS).
     *
     * @param  array<int, int>  $productIds
     * @return array<int, float>
     */
    private function soldPerDay(array $productIds): array
    {
        if ($productIds === []) {
            return [];
        }

        $since = now()->subDays(13)->startOfDay();

        $online = OrderItem::query()
            ->whereIn('product_id', $productIds)
            ->where('payment_status', PaymentStatus::Paid)
            ->where('created_at', '>=', $since)
            ->groupBy('product_id')
            ->selectRaw('product_id, SUM(quantity) as total')
            ->pluck('total', 'product_id');
        $pos = UpJurusanStockMovement::query()
            ->whereIn('product_id', $productIds)
            ->where('type', 'out')
            ->where('source', StockMovementSource::PosSale)
            ->where('created_at', '>=', $since)
            ->groupBy('product_id')
            ->selectRaw('product_id, SUM(quantity) as total')
            ->pluck('total', 'product_id');

        return collect($productIds)
            ->mapWithKeys(fn (int $id): array => [
                $id => round(((int) ($online[$id] ?? 0) + (int) ($pos[$id] ?? 0)) / 14, 1),
            ])
            ->all();
    }

    private function soldToday(User $seller): int
    {
        $start = now()->startOfDay();

        $online = (int) OrderItem::query()
            ->whereHas('product', fn ($q) => $q->where('seller_id', $seller->id))
            ->where('payment_status', PaymentStatus::Paid)
            ->where('created_at', '>=', $start)
            ->sum('quantity');
        $pos = (int) UpJurusanStockMovement::query()
            ->where('type', 'out')
            ->where('source', StockMovementSource::PosSale)
            ->whereHas('consignment', fn ($q) => $q->where('seller_id', $seller->id))
            ->where('created_at', '>=', $start)
            ->sum('quantity');

        return $online + $pos;
    }

    /**
     * Today's stock-affecting events: paid online sales and consignment movements.
     *
     * @return array<int, array{id: string, label: string, time: string, quantity: int}>
     */
    private function movementsToday(User $seller): array
    {
        $start = now()->startOfDay();

        $online = OrderItem::query()
            ->whereHas('product', fn ($q) => $q->where('seller_id', $seller->id))
            ->where('payment_status', PaymentStatus::Paid)
            ->where('created_at', '>=', $start)
            ->latest()
            ->limit(6)
            ->get(['id', 'product_name', 'variant_name', 'quantity', 'created_at'])
            ->map(fn (OrderItem $item): array => [
                'id' => 'online-'.$item->id,
                'label' => $item->displayName().' terjual online',
                'at' => $item->created_at,
                'quantity' => -$item->quantity,
            ]);
        $consignment = UpJurusanStockMovement::query()
            ->with(['consignment.product:id,name', 'consignment.variant:id,name'])
            ->whereHas('consignment', fn ($q) => $q->where('seller_id', $seller->id))
            ->where('created_at', '>=', $start)
            ->latest()
            ->limit(6)
            ->get()
            ->map(fn (UpJurusanStockMovement $movement): array => [
                'id' => 'consignment-'.$movement->id,
                'label' => ($movement->consignment?->displayName() ?? 'Produk titipan').' · '.match (true) {
                    $movement->type === 'in' => 'masuk',
                    $movement->source === StockMovementSource::PosSale => 'terjual (POS)',
                    $movement->source === StockMovementSource::OnlineOrder => 'terjual online',
                    default => 'koreksi',
                },
                'at' => $movement->created_at,
                'quantity' => $movement->type === 'in' ? $movement->quantity : -$movement->quantity,
            ]);

        $received = StockReceiptItem::query()
            ->with('receipt')
            ->whereHas('receipt', fn ($q) => $q->where('seller_id', $seller->id)->where('created_at', '>=', $start))
            ->latest('id')
            ->limit(6)
            ->get()
            ->map(fn (StockReceiptItem $item): array => [
                'id' => 'receipt-'.$item->id,
                'label' => $item->product_name.' · masuk'.($item->receipt->supplier ? " dari {$item->receipt->supplier}" : ''),
                'at' => $item->receipt->created_at,
                'quantity' => $item->quantity,
                'photo' => $item->receipt->photo_path === null
                    ? null
                    : route('seller.inventory.receipts.photo', $item->receipt, absolute: false),
            ]);

        return collect($online->all())
            ->merge($consignment->all())
            ->merge($received->all())
            ->sortByDesc('at')
            ->take(6)
            ->map(fn (array $row): array => [
                'id' => $row['id'],
                'label' => $row['label'],
                'time' => $row['at']?->format('H:i') ?? '',
                'quantity' => (int) $row['quantity'],
                'photo' => $row['photo'] ?? null,
            ])
            ->values()
            ->all();
    }
}
