<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\StockMovementSource;
use App\Enums\UpJurusanConsignmentStatus;
use App\Events\OrderItemsAwaitingVerification;
use App\Events\PendingOrderCreated;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Support\ConsignmentTransitionService;
use App\Support\DeliveryFeeService;
use App\Support\DeliveryFeeSettings;
use App\Support\DeliveryZones;
use App\Support\MoneyCalculationService;
use App\Support\OrderItemCancellation;
use App\Support\PreOrderRules;
use App\Support\ProductVariantSelection;
use App\Support\SalesAvailability;
use App\Support\SellerSanctionService;
use App\Support\TransactionCode;
use App\Traits\OwnerPayloadHelper;
use Illuminate\Database\QueryException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use RuntimeException;

class CheckoutController extends Controller
{
    use OwnerPayloadHelper;

    private const MAX_UNPAID_ORDERS = 5;

    public function confirm(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $selectedIds = $this->selectedCartItemIds($request);
        /** @var array<int, string> $closed */
        $closed = [];
        $items = $request->query('product')
            ? collect([$this->buyNowItemPayload($request)])
            : CartItem::query()
                ->with([
                    'product.category:id,name,slug',
                    'product.seller:id,name,sales_paused_at,sales_paused_until,sales_pause_message',
                    'product.upJurusan',
                    'product.upJurusanConsignments.upJurusan:id,name',
                    'product.variants:id,product_id',
                    'variant.upJurusanConsignments',
                ])
                ->where('user_id', $user->id)
                ->when($selectedIds !== [], fn ($query) => $query->whereIn('id', $selectedIds))
                ->latest()
                ->get()
                ->tap(function ($lines) use (&$closed): void {
                    $closed = SalesAvailability::reasons($lines->pluck('product'));
                })
                ->map(function (CartItem $cartItem) use (&$closed) {
                    $invalidReasons = [
                        ...ProductVariantSelection::invalidReasons($cartItem->product, $cartItem->variant),
                        ...PreOrderRules::invalidReasons($cartItem->product, $cartItem->quantity),
                        ...array_filter([$closed[$cartItem->product_id] ?? null]),
                    ];

                    return [
                        'id' => $cartItem->id,
                        'source' => 'cart',
                        'quantity' => $cartItem->quantity,
                        'subtotal' => $cartItem->quantity * $cartItem->product->unitPrice($cartItem->variant),
                        'note' => $cartItem->note,
                        'is_valid' => $invalidReasons === [],
                        'invalid_reasons' => $invalidReasons,
                        'variant' => ProductVariantSelection::linePayload($cartItem->product, $cartItem->variant),
                        'needs_variant' => ProductVariantSelection::invalidReasons($cartItem->product, $cartItem->variant) !== [],
                        'product' => $this->productPayload($cartItem->product, $cartItem->variant),
                    ];
                })
                ->values();

        return Inertia::render('checkout/confirm', [
            'items' => $items->all(),
            'summary' => [
                'total_items' => $items->sum('quantity'),
                'total_price' => $items->sum('subtotal'),
                'has_invalid_items' => $items->contains(fn (array $item) => $item['is_valid'] === false),
                'delivery_fee_tiers' => DeliveryFeeSettings::tiers(),
                'delivery_zones' => DeliveryZones::active(),
            ],
        ]);
    }

    public function __invoke(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();
        $selectedIds = $this->selectedCartItemIds($request);
        $request->merge([
            'pickup_method' => $request->input('pickup_method', 'pickup'),
            'payment_method' => $request->input('payment_method', PaymentMethod::Cash->value),
        ]);
        $validated = $request->validate([
            'pickup_method' => ['required', 'string', 'in:pickup,delivery'],
            'pickup_location' => ['required_if:pickup_method,delivery', 'nullable', 'string', 'max:255'],
            'delivery_zone_id' => ['nullable', 'string', 'max:40'],
            'payment_method' => ['required', 'string', 'in:cash'],
            'pickup_up_jurusan_id' => ['nullable', 'integer', 'exists:up_jurusans,id'],
            'selected_cart_item_ids' => ['nullable', 'array', 'max:50'],
            'selected_cart_item_ids.*' => ['integer', 'min:1'],
            'buy_now_product_id' => ['nullable', 'integer', 'exists:products,id'],
            'buy_now_quantity' => ['required_with:buy_now_product_id', 'nullable', 'integer', 'min:1', 'max:1000'],
            'buy_now_variant_id' => ['nullable', 'integer', 'min:1'],
        ]);

        if (count($selectedIds) > 50) {
            throw ValidationException::withMessages([
                'selected_cart_item_ids' => 'Maksimal 50 item keranjang per checkout.',
            ]);
        }

        $validated['delivery_zone'] = $this->deliveryZone($validated);

        $order = $this->createOrderWithRetry($user, $validated, $selectedIds);

        return to_route('orders.show', $order)->with('success', 'Pesanan berhasil dibuat.');
    }

    /**
     * Create the order inside a transaction, retrying when a concurrent
     * request wins the transaction-code race and a unique index rejects the
     * insert (SQLSTATE 23000 on MySQL/SQLite, 23505 on PostgreSQL). Each
     * attempt runs in its own transaction, so any partial work rolls back
     * before the retry.
     *
     * @param  array<string, mixed>  $validated
     * @param  array<int, int>  $selectedIds
     */
    private function createOrderWithRetry(User $user, array $validated, array $selectedIds): Order
    {
        $maxAttempts = 3;

        for ($attempt = 1; $attempt <= $maxAttempts; $attempt++) {
            // Reset per attempt so a retried transaction never dispatches
            // notifications for work that was rolled back.
            $pendingBySeller = [];
            $pendingUpItems = [];

            try {
                $order = DB::transaction(function () use ($user, $validated, $selectedIds, &$pendingBySeller, &$pendingUpItems) {
                    // Serialize concurrent checkouts for the same buyer by
                    // locking their user row; the unpaid-order limit is then
                    // checked inside the same transaction so two parallel
                    // requests can not both slip past the cap.
                    User::query()->whereKey($user->id)->lockForUpdate()->first();

                    $this->assertUnderUnpaidOrderLimit($user);

                    $order = Order::query()->create([
                        'code' => TransactionCode::unique(fn (string $code): bool => Order::query()->where('code', $code)->exists()),
                        'user_id' => $user->id,
                        'status' => OrderStatus::Open,
                        'payment_status' => PaymentStatus::Unpaid,
                        'payment_method' => PaymentMethod::Cash,
                        'total_price' => 0,
                        'pickup_method' => $validated['pickup_method'],
                        'pickup_location' => $validated['pickup_method'] === 'delivery'
                            ? $this->deliveryLocation($validated)
                            : null,
                        'expires_at' => now()->addHours(OrderItemCancellation::UNPAID_EXPIRY_HOURS),
                    ]);

                    $totalPrice = 0;
                    $processedIds = [];

                    if (isset($validated['buy_now_product_id'])) {
                        $productId = (int) $validated['buy_now_product_id'];
                        $product = Product::query()
                            ->lockForUpdate()
                            ->find($productId);
                        if ($product === null) {
                            throw ValidationException::withMessages([
                                'cart' => 'Produk yang dipilih sudah tidak tersedia.',
                            ]);
                        }
                        $quantity = (int) $validated['buy_now_quantity'];
                        $variant = ProductVariantSelection::resolve($product, $validated['buy_now_variant_id'] ?? null, 'cart', lock: true);

                        $totalPrice = $this->createOrderItem($order, $product, $variant, $quantity, $user, $pendingBySeller, $pendingUpItems, $this->pickupUpJurusanId($validated));

                        $this->applyTotals($order, $totalPrice, $validated);

                        return $order;
                    }

                    $cartItems = CartItem::query()
                        ->where('user_id', $user->id)
                        ->when($selectedIds !== [], fn ($query) => $query->whereIn('id', $selectedIds))
                        ->orderBy('product_id')
                        ->orderBy('id')
                        ->lockForUpdate()
                        ->get();

                    if ($cartItems->isEmpty()) {
                        throw ValidationException::withMessages([
                            'cart' => 'Cart masih kosong.',
                        ]);
                    }

                    foreach ($cartItems as $cartItem) {
                        $product = Product::query()
                            ->lockForUpdate()
                            ->find($cartItem->product_id);
                        if ($product === null) {
                            throw ValidationException::withMessages([
                                'cart' => 'Salah satu produk di keranjang sudah tidak tersedia. Silakan periksa kembali keranjang Anda.',
                            ]);
                        }

                        $variant = ProductVariantSelection::resolve($product, $cartItem->product_variant_id, 'cart', lock: true);

                        $totalPrice += $this->createOrderItem($order, $product, $variant, $cartItem->quantity, $user, $pendingBySeller, $pendingUpItems, $this->pickupUpJurusanId($validated), $cartItem->note);
                        $processedIds[] = $cartItem->id;
                    }

                    $this->applyTotals($order, $totalPrice, $validated);

                    CartItem::query()
                        ->where('user_id', $user->id)
                        ->whereIn('id', $processedIds)
                        ->delete();

                    return $order;
                });

                // Dispatch after commit so listeners never observe rolled-back
                // orders and always receive the final buyer name/order total.
                $this->dispatchPendingOrderNotifications($order, $user, $pendingBySeller, $pendingUpItems);

                return $order;
            } catch (QueryException $exception) {
                if (! $this->isUniqueConstraintViolation($exception) || $attempt === $maxAttempts) {
                    throw $exception;
                }

                usleep(random_int(0, 60_000));
            }
        }

        throw new RuntimeException('Unable to create the order after retrying code collisions.');
    }

    private function isUniqueConstraintViolation(QueryException $exception): bool
    {
        // Laravel 11+ surfaces code races as UniqueConstraintViolationException
        // (still a QueryException); its code preserves the driver SQLSTATE.
        if ($exception instanceof UniqueConstraintViolationException) {
            return true;
        }

        // MySQL/SQLite report 23000, PostgreSQL reports 23505.
        $codes = [(string) $exception->getCode()];
        $previous = $exception->getPrevious();

        if ($previous instanceof \PDOException && is_array($previous->errorInfo)) {
            $codes[] = (string) ($previous->errorInfo[0] ?? '');
        }

        return in_array('23000', $codes, true) || in_array('23505', $codes, true);
    }

    /**
     * UP Jurusan chosen by the buyer for consignment pickup, if any.
     *
     * @param  array<string, mixed>  $validated
     */
    private function pickupUpJurusanId(array $validated): ?int
    {
        $value = $validated['pickup_up_jurusan_id'] ?? null;

        return $value === null ? null : (int) $value;
    }

    private function assertUnderUnpaidOrderLimit(User $user): void
    {
        $openUnpaidCount = Order::query()
            ->where('user_id', $user->id)
            ->where('payment_status', PaymentStatus::Unpaid)
            ->whereNotIn('status', [
                OrderStatus::Cancelled->value,
                OrderStatus::Completed->value,
            ])
            ->count();

        if ($openUnpaidCount >= self::MAX_UNPAID_ORDERS) {
            throw ValidationException::withMessages([
                'cart' => 'Kamu sudah memiliki terlalu banyak pesanan yang belum dibayar. Selesaikan atau batalkan pesanan lama sebelum membuat yang baru.',
            ]);
        }
    }

    /**
     * The zone the buyer picked. Required for deliveries as soon as the
     * school has zones.
     *
     * @param  array<string, mixed>  $validated
     * @return array{id: string, name: string, covers: string|null, fee: int, eta: string|null, breaks_only: bool, tiered: bool, active: bool}|null
     */
    private function deliveryZone(array $validated): ?array
    {
        if ($validated['pickup_method'] !== 'delivery') {
            return null;
        }

        $zones = DeliveryZones::active();

        if ($zones === []) {
            return null;
        }

        if (mb_strlen((string) $validated['pickup_location']) > DeliveryZones::MAX_LOCATION) {
            throw ValidationException::withMessages([
                'pickup_location' => 'Lokasi pengantaran maksimal '.DeliveryZones::MAX_LOCATION.' karakter.',
            ]);
        }

        foreach ($zones as $zone) {
            if ($zone['id'] === ($validated['delivery_zone_id'] ?? null)) {
                return $zone;
            }
        }

        throw ValidationException::withMessages([
            'delivery_zone_id' => 'Pilih zona pengantaran.',
        ]);
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function deliveryLocation(array $validated): ?string
    {
        $place = $validated['pickup_location'] ?? null;
        $zone = $validated['delivery_zone'];

        return $zone !== null && $place !== null ? DeliveryZones::location($zone, $place) : $place;
    }

    /**
     * Finalize order totals: delivery orders carry their zone's fee, or else
     * the fee of the highest tier rule whose min_spend the item subtotal
     * reaches, snapshotted at checkout.
     *
     * @param  array<string, mixed>  $validated
     */
    private function applyTotals(Order $order, int $itemsTotal, array $validated): void
    {
        $tier = match (true) {
            $validated['pickup_method'] !== 'delivery' => null,
            $validated['delivery_zone'] !== null => DeliveryZones::fee($validated['delivery_zone'], $itemsTotal),
            default => DeliveryFeeService::matchingTier($itemsTotal),
        };
        $deliveryFee = (int) ($tier['fee'] ?? 0);

        $order->update([
            'total_price' => $itemsTotal + $deliveryFee,
            'delivery_fee' => $deliveryFee,
            'delivery_fee_min_spend' => isset($tier['min_spend']) ? (int) $tier['min_spend'] : null,
        ]);
    }

    /**
     * @return array<int, int>
     */
    private function selectedCartItemIds(Request $request): array
    {
        $items = $request->has('selected_cart_item_ids')
            ? $request->input('selected_cart_item_ids', [])
            : $request->query('items', []);

        if (is_string($items)) {
            $items = explode(',', $items);
        }

        if (! is_array($items)) {
            return [];
        }

        return collect($items)
            ->map(fn ($item) => (int) $item)
            ->filter(fn (int $item) => $item > 0)
            ->unique()
            ->values()
            ->all();
    }

    /**
     * @return array{id: int, source: 'buy_now', quantity: int, subtotal: int, is_valid: bool, invalid_reasons: list<string>, variant: array{id: int, name: string, label: string|null}|null, needs_variant: bool, product: array<string, mixed>}
     */
    private function buyNowItemPayload(Request $request): array
    {
        $product = Product::query()
            ->with([
                'category:id,name,slug',
                'seller:id,name',
                'upJurusan:id,name',
                'upJurusanConsignments.upJurusan:id,name',
                'variants.upJurusanConsignments',
            ])
            ->where('slug', $request->query('product'))
            ->firstOrFail();
        abort_unless($product->status === ProductStatus::Approved, 404);
        abort_if(
            $product->seller_id !== null && SellerSanctionService::isSellerSuspended((int) $product->seller_id),
            404,
        );

        $quantity = min(1000, max(1, (int) $request->integer('quantity', 1)));
        $requestedVariantId = $request->integer('variant') ?: null;
        $variant = $requestedVariantId === null
            ? null
            : $product->variants->firstWhere('id', $requestedVariantId);
        abort_if($requestedVariantId !== null && $variant === null, 404);

        $invalidReasons = [
            ...ProductVariantSelection::invalidReasons($product, $variant),
            ...PreOrderRules::invalidReasons($product, $quantity),
            ...array_filter([SalesAvailability::reasonFor($product)]),
        ];

        return [
            'id' => $product->id,
            'source' => 'buy_now',
            'quantity' => $quantity,
            'subtotal' => $quantity * $product->unitPrice($variant),
            'is_valid' => $invalidReasons === [],
            'invalid_reasons' => $invalidReasons,
            'variant' => ProductVariantSelection::linePayload($product, $variant),
            'needs_variant' => ProductVariantSelection::invalidReasons($product, $variant) !== [],
            'product' => $this->productPayload($product, $variant),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function productPayload(Product $product, ?ProductVariant $variant = null): array
    {
        return [
            'id' => $product->id,
            'name' => $product->name,
            'slug' => $product->slug,
            'price' => $product->unitPrice($variant),
            'stock' => $product->sellableStock($variant),
            'is_pre_order' => $product->isPreOrder(),
            'pre_order_estimate_days' => $product->pre_order_estimate_days,
            'pre_order_deadline' => $product->pre_order_deadline?->toDateString(),
            'pre_order_status' => $product->preOrderStatus()?->value,
            'pre_order_min_quantity' => $product->pre_order_min_quantity,
            'pre_order_note' => $product->pre_order_note,
            'image' => $product->image,
            'seller' => $this->productOwnerPayload($product),
            'category' => [
                'id' => $product->category->id,
                'name' => $product->category->name,
                'slug' => $product->category->slug,
            ],
            'pickup_place' => $this->pickupPlacePayload($product),
        ];
    }

    /**
     * @return array{id: int, name: string}|null
     */
    private function pickupPlacePayload(Product $product): ?array
    {
        $pickupPlace = $product->upJurusanConsignments
            ->first()
            ?->upJurusan;

        return $pickupPlace ? [
            'id' => $pickupPlace->id,
            'name' => $pickupPlace->name,
        ] : null;
    }

    /**
     * @param  array<int, list<array{id: int, product_id: int, name: string}>>  $pendingBySeller
     * @param  array<int, list<array{id: int, product_id: int, name: string}>>  $pendingUpItems
     */
    private function createOrderItem(Order $order, Product $product, ?ProductVariant $variant, int $quantity, User $actor, array &$pendingBySeller, array &$pendingUpItems = [], ?int $upJurusanId = null, ?string $note = null): int
    {
        $lineName = $variant === null ? $product->name : "{$product->name} ({$variant->name})";

        // Self-purchase is intentionally allowed (see CheckoutTest multi-seller:
        // own product creates an order item but dispatches no seller notification).
        if ($product->status !== ProductStatus::Approved) {
            throw ValidationException::withMessages([
                'cart' => "Produk {$product->name} tidak tersedia untuk checkout.",
            ]);
        }

        if ($product->seller_id !== null && SellerSanctionService::isSellerSuspended((int) $product->seller_id)) {
            throw ValidationException::withMessages([
                'cart' => "Produk {$product->name} tidak tersedia karena penjual sedang disuspend.",
            ]);
        }

        SalesAvailability::assertOpen($product);

        if ($quantity < 1 || $quantity > 1000) {
            throw ValidationException::withMessages([
                'cart' => "Quantity {$product->name} harus antara 1 sampai 1000.",
            ]);
        }

        if (! $product->isPreOrder() && $quantity > $product->sellableStock($variant)) {
            throw ValidationException::withMessages([
                'cart' => "Quantity {$lineName} melebihi stok tersedia.",
            ]);
        }

        PreOrderRules::assertPurchasableForCheckout($product, $quantity);

        $unitPrice = $product->unitPrice($variant);
        $subtotal = $quantity * $unitPrice;

        $orderItem = OrderItem::query()->create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant?->id,
            'product_name' => $product->name,
            'variant_name' => $variant?->name,
            'buyer_note' => $note,
            'price' => $unitPrice,
            'quantity' => $quantity,
            'subtotal' => $subtotal,
            'status' => OrderItemStatus::Pending,
            'payment_status' => PaymentStatus::Unpaid,
            'payment_method' => PaymentMethod::Cash,
            'is_pre_order' => $product->isPreOrder(),
            'pre_order_estimate_days' => $product->isPreOrder() ? $product->pre_order_estimate_days : null,
            'pre_order_deadline' => $product->isPreOrder() ? $product->pre_order_deadline?->toDateString() : null,
            'pre_order_min_quantity' => $product->isPreOrder() ? $product->pre_order_min_quantity : null,
            'pre_order_note' => $product->isPreOrder() ? $product->pre_order_note : null,
        ]);

        if ($product->seller_id !== null && $product->seller_id !== $actor->id) {
            $pendingBySeller[$product->seller_id][] = [
                'id' => $orderItem->id,
                'product_id' => $product->id,
                'name' => $product->name,
            ];
        } elseif ($product->seller_id === null && $product->up_jurusan_id !== null) {
            // UP-owned items have no seller; track them per UP so pickets
            // are still notified via up_jurusan_id.
            $pendingUpItems[(int) $product->up_jurusan_id][] = [
                'id' => $orderItem->id,
                'product_id' => $product->id,
                'name' => $product->name,
            ];
        }

        if ($product->isPreOrder()) {
            return $subtotal;
        }

        if ($product->usesConsignmentStock()) {
            $this->recordConsignmentSale($order, $product, $variant, $actor, $quantity, $upJurusanId);
        } else {
            $variant?->update([
                'stock' => $variant->stock - $quantity,
            ]);
            $product->update([
                'stock' => $product->stock - $quantity,
            ]);

            $product->dispatchLowStockNotificationIfReached($variant);

            if ($product->seller_id === null && $product->up_jurusan_id !== null) {
                $money = MoneyCalculationService::upOwnedProductSaleSplit($product->unitPrice($variant), $quantity);

                UpJurusanStockMovement::query()->create([
                    'up_jurusan_consignment_id' => null,
                    'product_id' => $product->id,
                    'product_variant_id' => $variant?->id,
                    'order_id' => $order->id,
                    'user_id' => $actor->id,
                    'type' => 'out',
                    'source' => StockMovementSource::OnlineOrder,
                    'quantity' => $quantity,
                    ...$money,
                ]);
            }
        }

        return $subtotal;
    }

    /**
     * Dispatch one pending-order event per seller involved in the order.
     * Runs after the checkout transaction commits so the buyer name and
     * total price always describe the final persisted order.
     *
     * @param  array<int, list<array{id: int, product_id: int, name: string}>>  $pendingBySeller
     * @param  array<int, list<array{id: int, product_id: int, name: string}>>  $pendingUpItems
     */
    private function dispatchPendingOrderNotifications(Order $order, User $buyer, array $pendingBySeller, array $pendingUpItems = []): void
    {
        foreach ($pendingBySeller as $sellerId => $items) {
            $first = $items[0];

            PendingOrderCreated::dispatch(
                orderId: $order->id,
                orderNumber: $order->code ?? "TRX-{$order->id}",
                productId: $first['product_id'],
                productName: $first['name'],
                sellerId: $sellerId,
                buyerName: $buyer->name,
                totalPrice: (int) $order->total_price,
                orderItemId: $first['id'],
            );
        }

        /** @var Collection<int, array{id: int, product_id: int, name: string}> $allItems */
        $allItems = collect($pendingBySeller)->flatten(1)
            ->concat(collect($pendingUpItems)->flatten(1))
            ->values();

        $this->notifyPicketsOfNewItems($order, $allItems);
    }

    /**
     * Group the pending items by the up jurusan that must verify them and
     * fire one new-work event per group. Self-managed items never involve a
     * picket and are skipped.
     *
     * @param  Collection<int, array{id: int, product_id: int, name: string}>  $items
     */
    private function notifyPicketsOfNewItems(Order $order, Collection $items): void
    {
        if ($items->isEmpty()) {
            return;
        }

        $products = Product::query()
            ->whereIn('id', $items->pluck('product_id'))
            ->with('upJurusanConsignments:id,product_id,up_jurusan_id')
            ->get()
            ->keyBy('id');

        $byUpJurusan = [];

        foreach ($items as $item) {
            $product = $products->get($item['product_id']);

            if ($product === null) {
                continue;
            }

            $upJurusanId = $product->up_jurusan_id
                ?? $product->upJurusanConsignments->first()?->up_jurusan_id;

            if ($upJurusanId === null) {
                continue;
            }

            $byUpJurusan[(int) $upJurusanId][] = $item;
        }

        foreach ($byUpJurusan as $upJurusanId => $ujItems) {
            OrderItemsAwaitingVerification::dispatch(
                upJurusanId: $upJurusanId,
                orderId: $order->id,
                orderCode: $order->code ?? "TRX-{$order->id}",
                itemCount: count($ujItems),
            );
        }
    }

    /**
     * Consume consignment stock for a checkout line. When the buyer chose a
     * specific UP ($upJurusanId), only that UP's consignments may be used:
     * an empty UP fails instead of silently borrowing another UP's stock,
     * keeping multi-UP isolation strict.
     */
    private function recordConsignmentSale(Order $order, Product $product, ?ProductVariant $variant, User $actor, int $quantity, ?int $upJurusanId = null): void
    {
        $remaining = $quantity;
        $consignments = UpJurusanConsignment::query()
            ->where('product_id', $product->id)
            ->where('product_variant_id', $variant?->id)
            ->whereIn('status', [
                UpJurusanConsignmentStatus::Received->value,
                UpJurusanConsignmentStatus::Completed->value,
            ])
            ->when($upJurusanId !== null, fn ($query) => $query->where('up_jurusan_id', $upJurusanId))
            ->whereColumn('received_quantity', '>', 'sold_quantity')
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        foreach ($consignments as $consignment) {
            if ($remaining <= 0) {
                return;
            }

            $available = $consignment->received_quantity - $consignment->sold_quantity;
            $sold = min($remaining, $available);
            $money = MoneyCalculationService::consignmentSaleSplit(
                $product->unitPrice($variant),
                $sold,
                (int) ($consignment->commission_rate ?? 0),
            );

            ConsignmentTransitionService::recordSold($consignment, $sold);
            UpJurusanStockMovement::query()->create([
                'up_jurusan_consignment_id' => $consignment->id,
                'product_id' => null,
                'order_id' => $order->id,
                'user_id' => $actor->id,
                'type' => 'out',
                'source' => StockMovementSource::OnlineOrder,
                'quantity' => $sold,
                ...$money,
            ]);

            $remaining -= $sold;
        }

        if ($remaining > 0) {
            $lineName = $variant === null ? $product->name : "{$product->name} ({$variant->name})";

            throw ValidationException::withMessages([
                'cart' => "Quantity {$lineName} melebihi stok tersedia.",
            ]);
        }
    }

    /**
     * @return array{id: int|null, name: string|null}
     */
    private function productOwnerPayload(Product $product): array
    {
        return $this->sellerOwnerPayload($product);
    }
}
