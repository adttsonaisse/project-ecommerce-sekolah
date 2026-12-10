<?php

namespace App\Http\Controllers;

use App\Enums\ProductSalesMethod;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockReceipt;
use App\Models\StockReceiptItem;
use App\Models\User;
use App\Support\UploadedMedia;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class SellerStockReceiptController extends Controller
{
    private const MAX_STOCK = 100_000;

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'supplier' => ['nullable', 'string', 'max:255'],
            'received_on' => ['required', 'date_format:Y-m-d', 'before_or_equal:tomorrow'],
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer'],
            'items.*.variant_id' => ['nullable', 'integer'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
            'items.*.unit_cost' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'photo' => ['nullable', ...UploadedMedia::IMAGE_RULES],
        ], [
            'items.required' => 'Pilih minimal satu produk.',
            'photo.max' => 'Ukuran foto maksimal 2 MB.',
        ]);

        /** @var User $seller */
        $seller = $request->user();
        $photo = $request->file('photo');
        $path = $photo instanceof UploadedFile ? UploadedMedia::store($photo, 'receipts') : null;

        try {
            $total = DB::transaction(fn (): int => $this->receive($seller, $validated, $path));
        } catch (Throwable $exception) {
            UploadedMedia::delete($path);

            throw $exception;
        }

        return to_route('seller.inventory.index')
            ->with('success', "{$total} item masuk ke stok.");
    }

    public function photo(Request $request, StockReceipt $receipt): Response
    {
        abort_unless($receipt->seller_id === $request->user()?->id, 403);
        abort_if($receipt->photo_path === null, 404);

        return MediaController::serve($receipt->photo_path);
    }

    /**
     * Products this seller can receive stock for, one row per variant.
     *
     * @return list<array{key: string, product_id: int, variant_id: int|null, name: string, stock: int, unit_cost: int}>
     */
    public static function receivable(User $seller): array
    {
        $products = Product::query()
            ->with('variants')
            ->where('seller_id', $seller->id)
            ->where('sales_method', '!=', ProductSalesMethod::UpJurusan)
            ->orderBy('name')
            ->get()
            ->reject(fn (Product $product): bool => $product->isPreOrder());

        // The latest price paid for each product, as the suggested cost.
        $costs = StockReceiptItem::query()
            ->whereIn('product_id', $products->pluck('id'))
            ->orderBy('id')
            ->get(['product_id', 'product_variant_id', 'unit_cost'])
            ->mapWithKeys(fn (StockReceiptItem $item): array => [
                "{$item->product_id}:{$item->product_variant_id}" => $item->unit_cost,
            ]);

        $rows = [];

        foreach ($products as $product) {
            foreach ($product->variants->isEmpty() ? [null] : $product->variants as $variant) {
                $key = "{$product->id}:{$variant?->id}";
                $rows[] = [
                    'key' => $key,
                    'product_id' => $product->id,
                    'variant_id' => $variant?->id,
                    'name' => $variant === null ? $product->name : "{$product->name} ({$variant->name})",
                    'stock' => (int) ($variant === null ? $product->stock : $variant->stock),
                    'unit_cost' => (int) ($costs[$key] ?? 0),
                ];
            }
        }

        return $rows;
    }

    /**
     * @param  array{supplier?: string|null, received_on: string, items: list<array{product_id: int, variant_id?: int|null, quantity: int, unit_cost?: int|null}>}  $validated
     */
    private function receive(User $seller, array $validated, ?string $path): int
    {
        $receipt = StockReceipt::query()->create([
            'seller_id' => $seller->id,
            'supplier' => $validated['supplier'] ?? null,
            'received_on' => $validated['received_on'],
            'photo_path' => $path,
        ]);
        $total = 0;
        $cost = 0;

        // Lock in a fixed order so two receipts can not deadlock.
        $items = $validated['items'];
        usort($items, fn (array $a, array $b): int => $a['product_id'] <=> $b['product_id']);

        foreach ($items as $item) {
            $product = Product::query()
                ->where('seller_id', $seller->id)
                ->where('sales_method', '!=', ProductSalesMethod::UpJurusan)
                ->lockForUpdate()
                ->whereKey($item['product_id'])
                ->first();

            if ($product === null || $product->isPreOrder()) {
                throw ValidationException::withMessages([
                    'items' => 'Salah satu produk tidak bisa ditambah stoknya dari sini.',
                ]);
            }

            $variant = $product->hasVariants()
                ? ProductVariant::query()
                    ->where('product_id', $product->id)
                    ->lockForUpdate()
                    ->whereKey($item['variant_id'] ?? 0)
                    ->first()
                : null;

            if ($product->hasVariants() && $variant === null) {
                throw ValidationException::withMessages([
                    'items' => "Pilih varian untuk {$product->name}.",
                ]);
            }

            $quantity = (int) $item['quantity'];
            $target = $variant ?? $product;

            if ($target->stock + $quantity > self::MAX_STOCK) {
                throw ValidationException::withMessages([
                    'items' => "Stok {$product->name} melebihi batas ".number_format(self::MAX_STOCK, 0, ',', '.').'.',
                ]);
            }

            $target->update(['stock' => $target->stock + $quantity]);

            if ($variant !== null) {
                $product->syncFromVariants();
            }

            $receipt->items()->create([
                'product_id' => $product->id,
                'product_variant_id' => $variant?->id,
                'product_name' => $variant === null ? $product->name : "{$product->name} ({$variant->name})",
                'quantity' => $quantity,
                'unit_cost' => (int) ($item['unit_cost'] ?? 0),
            ]);

            $total += $quantity;
            $cost += $quantity * (int) ($item['unit_cost'] ?? 0);
        }

        $receipt->update(['total_cost' => $cost]);

        return $total;
    }
}
