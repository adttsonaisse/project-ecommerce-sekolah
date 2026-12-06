<?php

namespace App\Http\Controllers;

use App\Enums\ProductStatus;
use App\Models\CartItem;
use App\Models\Product;
use App\Models\User;
use App\Support\PreOrderRules;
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
                'product.seller:id,name',
                'product.upJurusan:id,name',
                'product.upJurusanConsignments:id,product_id,status,received_quantity,sold_quantity',
            ])
            ->where('user_id', $user->id)
            ->latest()
            ->get()
            ->map(function (CartItem $cartItem) {
                $invalidReasons = PreOrderRules::invalidReasons($cartItem->product, $cartItem->quantity);

                return [
                    'id' => $cartItem->id,
                    'quantity' => $cartItem->quantity,
                    'subtotal' => $cartItem->quantity * $cartItem->product->price,
                    'is_valid' => $invalidReasons === [],
                    'invalid_reasons' => $invalidReasons,
                    'product' => [
                        'id' => $cartItem->product->id,
                        'name' => $cartItem->product->name,
                        'slug' => $cartItem->product->slug,
                        'price' => $cartItem->product->price,
                        'stock' => $cartItem->product->availableStock(),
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

        /** @var User $user */
        $user = $request->user();
        $quantity = $this->validatedQuantity($request);

        $cartItem = UniqueViolationRetry::run(
            fn (): CartItem => DB::transaction(function () use ($user, $product, $quantity): CartItem {
                $existing = CartItem::query()
                    ->where('user_id', $user->id)
                    ->where('product_id', $product->id)
                    ->lockForUpdate()
                    ->first();

                $nextQuantity = $quantity + ($existing->quantity ?? 0);

                if ($nextQuantity > 1000) {
                    throw ValidationException::withMessages([
                        'quantity' => 'Quantity maksimal per produk di keranjang adalah 1000.',
                    ]);
                }

                $this->ensureQuantityDoesNotExceedStock($nextQuantity, $product);
                PreOrderRules::assertPurchasable($product, $nextQuantity);

                if ($existing) {
                    $existing->update(['quantity' => $nextQuantity]);

                    return $existing;
                }

                return CartItem::query()->create([
                    'user_id' => $user->id,
                    'product_id' => $product->id,
                    'quantity' => $quantity,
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

            $current->load('product');

            if ($current->product->status !== ProductStatus::Approved
                || ($current->product->seller_id !== null && SellerSanctionService::isSellerSuspended((int) $current->product->seller_id))
            ) {
                throw ValidationException::withMessages([
                    'cart' => 'Produk ini tidak lagi tersedia.',
                ]);
            }

            $this->ensureQuantityDoesNotExceedStock($quantity, $current->product);
            PreOrderRules::assertPurchasable($current->product, $quantity);

            $current->update(['quantity' => $quantity]);
        });

        return to_route('cart.index');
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

    private function ensureQuantityDoesNotExceedStock(int $quantity, Product $product): void
    {
        if ($product->isPreOrder()) {
            return;
        }

        $stock = $product->availableStock();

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
