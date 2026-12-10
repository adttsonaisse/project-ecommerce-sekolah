<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Support\PreOrderRules;
use App\Support\ProductVariantSelection;
use App\Support\SalesAvailability;
use App\Support\SellerSanctionService;
use App\Support\UniqueViolationRetry;
use App\Traits\OwnerPayloadHelper;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CartController extends Controller
{
    use OwnerPayloadHelper;

    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $items = CartItem::query()
            ->with([
                'product.category:id,name,slug',
                'product.seller:id,name,sales_paused_at,sales_paused_until,sales_pause_message',
                'product.upJurusan',
                'product.upJurusanConsignments:id,product_id,up_jurusan_id,status,received_quantity,sold_quantity',
                'product.variants:id,product_id',
                'variant.upJurusanConsignments:id,product_variant_id,status,received_quantity,sold_quantity',
            ])
            ->where('user_id', $user->id)
            ->latest()
            ->get();
        $closed = SalesAvailability::reasons($items->pluck('product'));
        $items = $items
            ->map(function (CartItem $cartItem) use ($closed) {
                $product = $cartItem->product;
                $variant = $cartItem->variant;
                $invalidReasons = [
                    ...ProductVariantSelection::invalidReasons($product, $variant),
                    ...PreOrderRules::invalidReasons($product, $cartItem->quantity),
                    ...array_filter([$closed[$product->id] ?? null]),
                ];

                return [
                    'id' => $cartItem->id,
                    'quantity' => $cartItem->quantity,
                    'subtotal' => $cartItem->quantity * $product->unitPrice($variant),
                    'is_valid' => $invalidReasons === [],
                    'invalid_reasons' => $invalidReasons,
                    'note' => $cartItem->note,
                    'variant' => ProductVariantSelection::linePayload($product, $variant),
                    'closed_reason' => $closed[$product->id] ?? null,
                    'needs_variant' => ProductVariantSelection::invalidReasons($product, $variant) !== [],
                    'product' => [
                        'id' => $cartItem->product->id,
                        'name' => $cartItem->product->name,
                        'slug' => $cartItem->product->slug,
                        'price' => $product->unitPrice($variant),
                        'stock' => $product->sellableStock($variant),
                        'is_pre_order' => $cartItem->product->isPreOrder(),
                        'pre_order_estimate_days' => $cartItem->product->pre_order_estimate_days,
                        'pre_order_deadline' => $cartItem->product->pre_order_deadline?->toDateString(),
                        'pre_order_status' => $cartItem->product->preOrderStatus()?->value,
                        'pre_order_min_quantity' => $cartItem->product->pre_order_min_quantity,
                        'pre_order_note' => $cartItem->product->pre_order_note,
                        'image' => $cartItem->product->image,
                        'seller' => $this->cartItemOwnerPayload($cartItem->product),
                        'category' => [
                            'id' => $cartItem->product->category->id,
                            'name' => $cartItem->product->category->name,
                            'slug' => $cartItem->product->category->slug,
                        ],
                    ],
                ];
            })
            ->values();

        return Inertia::render('cart/index', [
            'items' => $items->all(),
            'summary' => [
                'total_items' => $items->sum('quantity'),
                'total_price' => $items->sum('subtotal'),
                'has_invalid_items' => $items->contains(fn (array $item) => $item['is_valid'] === false),
            ],
        ]);
    }

    public function store(Request $request, Product $product): RedirectResponse
    {
        abort_unless($product->status === ProductStatus::Approved, 404);

        if ($product->seller_id !== null && SellerSanctionService::isSellerSuspended((int) $product->seller_id)) {
            throw ValidationException::withMessages([
                'cart' => 'Produk dari penjual yang sedang disuspend tidak dapat ditambahkan ke keranjang.',
            ]);
        }

        if ($product->seller_id !== null) {
            $product->loadMissing('seller:id,expires_at');

            if ($product->seller !== null && $product->seller->isExpired()) {
                throw ValidationException::withMessages([
                    'cart' => 'Produk dari penjual yang akunnya sudah kedaluwarsa tidak dapat ditambahkan ke keranjang.',
                ]);
            }
        }

        SalesAvailability::assertOpen($product);

        /** @var User $user */
        $user = $request->user();
        $quantity = $this->validatedQuantity($request);
        $validated = $request->validate([
            'variant_id' => ['nullable', 'integer', 'min:1'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);
        $variantId = $validated['variant_id'] ?? null;
        $note = $validated['note'] ?? null;

        $cartItem = UniqueViolationRetry::run(
            fn (): CartItem => DB::transaction(function () use ($user, $product, $quantity, $variantId, $note): CartItem {
                // Lines without a variant have a NULL variant id, which the
                // unique index does not cover: serialize this buyer's cart
                // writes so two requests can not both insert the same line.
                User::query()->whereKey($user->id)->lockForUpdate()->first();

                $variant = ProductVariantSelection::resolve($product, $variantId, 'variant_id');
                $existing = CartItem::query()
                    ->where('user_id', $user->id)
                    ->where('product_id', $product->id)
                    ->where('product_variant_id', $variant?->id)
                    ->lockForUpdate()
                    ->first();

                $nextQuantity = $quantity + ($existing->quantity ?? 0);

                if ($nextQuantity > 1000) {
                    throw ValidationException::withMessages([
                        'quantity' => 'Quantity maksimal per produk di keranjang adalah 1000.',
                    ]);
                }

                $this->ensureQuantityDoesNotExceedStock($nextQuantity, $product, $variant);
                PreOrderRules::assertPurchasable($product, $nextQuantity);

                if ($existing) {
                    $existing->update([
                        'quantity' => $nextQuantity,
                        'note' => $note ?? $existing->note,
                    ]);

                    return $existing;
                }

                return CartItem::query()->create([
                    'user_id' => $user->id,
                    'product_id' => $product->id,
                    'product_variant_id' => $variant?->id,
                    'quantity' => $quantity,
                    'note' => $note,
                ]);
            }),
        );

        if ($request->input('redirect_to') === 'checkout.confirm') {
            return to_route('checkout.confirm', ['items' => (string) $cartItem->id]);
        }

        return back(302, [], route('cart.index'))->with('success', 'Produk ditambahkan ke keranjang.');
    }

    public function update(Request $request, CartItem $cartItem): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        $quantity = $this->validatedQuantity($request);

        DB::transaction(function () use ($user, $cartItem, $quantity): void {
            $current = CartItem::query()
                ->whereKey($cartItem->id)
                ->lockForUpdate()
                ->firstOrFail();

            abort_unless($current->user_id === $user->id, 404);

            $current->load(['product', 'variant']);

            if ($current->product->status !== ProductStatus::Approved
                || ($current->product->seller_id !== null && SellerSanctionService::isSellerSuspended((int) $current->product->seller_id))
            ) {
                throw ValidationException::withMessages([
                    'cart' => 'Produk ini tidak lagi tersedia.',
                ]);
            }

            if (ProductVariantSelection::invalidReasons($current->product, $current->variant) !== []) {
                throw ValidationException::withMessages([
                    'cart' => 'Pilih varian produk ini lagi dari halaman produk.',
                ]);
            }

            $this->ensureQuantityDoesNotExceedStock($quantity, $current->product, $current->variant);
            PreOrderRules::assertPurchasable($current->product, $quantity);

            $current->update(['quantity' => $quantity]);
        });

        // The "added to cart" drawer edits quantities without leaving the product page.
        return back(302, [], route('cart.index'));
    }

    public function destroy(Request $request, CartItem $cartItem): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless($cartItem->user_id === $user->id, 404);

        $cartItem->delete();

        return to_route('cart.index');
    }

    private function validatedQuantity(Request $request): int
    {
        $validated = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);

        return (int) $validated['quantity'];
    }

    private function ensureQuantityDoesNotExceedStock(int $quantity, Product $product, ?ProductVariant $variant = null): void
    {
        if ($product->isPreOrder()) {
            return;
        }

        $stock = $product->sellableStock($variant);

        if ($quantity <= $stock) {
            return;
        }

        throw ValidationException::withMessages([
            'quantity' => 'Quantity tidak boleh melebihi stok tersedia.',
        ]);
    }

    /**
     * @return array{id: int|null, name: string|null}
     */
    private function cartItemOwnerPayload(Product $product): array
    {
        return $this->sellerOwnerPayload($product);
    }
}
