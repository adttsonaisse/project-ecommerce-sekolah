<?php

namespace App\Http\Controllers;

use App\Enums\BuyerViolationType;
use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderConversation;
use App\Models\OrderItem;
use App\Models\User;
use App\Support\BuyerSanctionService;
use App\Support\OrderItemCancellation;
use App\Support\OrderItemFulfillment;
use App\Support\OrderSettlementService;
use App\Support\PreOrderRules;
use App\Support\ProductVariantSelection;
use App\Support\Refunds;
use App\Support\SellerSanctionService;
use App\Traits\OwnerPayloadHelper;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class BuyerOrderController extends Controller
{
    use OwnerPayloadHelper;

    public function index(Request $request): Response
    {
        /** @var User $buyer */
        $buyer = $request->user();

        $orders = Order::query()
            ->with(['items.product.seller:id,name', 'items.product.upJurusan:id,name'])
            ->withCount('items')
            ->where('user_id', $buyer->id)
            ->latest()
            ->paginate(10)
            ->withQueryString();

        $orderIds = $orders->getCollection()->pluck('id');
        $conversationsByOrder = OrderConversation::query()
            ->whereIn('order_id', $orderIds)
            ->where('buyer_id', $buyer->id)
            ->withCount([
                'messages as unread_count' => fn ($query) => $query
                    ->whereNull('read_at')
                    ->where('sender_id', '!=', $buyer->id),
            ])
            ->get()
            ->groupBy('order_id');

        return Inertia::render('orders/index', [
            'orders' => $orders->through(function (Order $order) use ($conversationsByOrder) {
                $payload = $this->orderPayload($order, 3);
                $payload['chat_sellers'] = $this->chatSellersFromConversations(
                    $order,
                    $conversationsByOrder->get($order->id, collect())->keyBy('seller_id'),
                );

                return $payload;
            }),
            'active_sanction' => $this->activeSanctionPayload($buyer),
            'summary' => $this->orderSummaryPayload($buyer),
        ]);
    }

    public function show(Request $request, Order $order): Response
    {
        /** @var User $buyer */
        $buyer = $request->user();

        abort_unless($order->user_id === $buyer->id, 404);

        $order->load(['items.product.seller:id,name', 'items.product.upJurusan:id,name', 'items.refund'])->loadCount('items');

        $payload = $this->orderPayload($order);
        $payload['refunds'] = $order->items->map(fn (OrderItem $item): array => [
            'item_id' => $item->id,
            'name' => $item->displayName(),
            'quantity' => $item->quantity,
            ...Refunds::payload($item->setRelation('order', $order)),
        ])->values()->all();
        $payload['chat_sellers'] = $this->chatSellersPayload($order, $buyer);

        return Inertia::render('orders/show', [
            'order' => $payload,
        ]);
    }

    public function complete(Request $request, Order $order): RedirectResponse
    {
        /** @var User $buyer */
        $buyer = $request->user();

        abort_unless($order->user_id === $buyer->id, 404);

        DB::transaction(function () use ($order) {
            /** @var Order $current */
            $current = Order::query()
                ->lockForUpdate()
                ->findOrFail($order->id);

            $lockedItems = OrderItem::query()
                ->where('order_id', $current->id)
                ->lockForUpdate()
                ->get(['id', 'order_id', 'status', 'payment_status']);

            $sentItems = $lockedItems
                ->filter(fn (OrderItem $item) => $item->status === OrderItemStatus::Sent);

            if ($sentItems->isEmpty()) {
                throw ValidationException::withMessages([
                    'order' => 'Tidak ada item yang sedang dikirim untuk diselesaikan.',
                ]);
            }

            foreach ($sentItems as $item) {
                OrderItemFulfillment::assertCanComplete($item);
            }

            OrderItem::query()
                ->whereIn('id', $sentItems->pluck('id'))
                ->where('status', OrderItemStatus::Sent)
                ->where('payment_status', PaymentStatus::Paid)
                ->update(['status' => OrderItemStatus::Completed, 'status_changed_at' => now()]);

            OrderSettlementService::sync($current->fresh(['items']));
        });

        return to_route('orders.show', $order)
            ->with('success', 'Pesanan berhasil ditandai selesai.');
    }

    public function cancel(Request $request, Order $order): RedirectResponse
    {
        /** @var User $buyer */
        $buyer = $request->user();

        abort_unless($order->user_id === $buyer->id, 404);

        $validated = $request->validate([
            'cancel_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $result = OrderItemCancellation::cancelOrder(
            $order,
            $buyer,
            $validated['cancel_reason'] ?? 'Dibatalkan oleh pembeli',
            asBuyer: true,
        );

        $hadInProduction = $result['had_in_production'];

        try {
            BuyerSanctionService::recordViolation(
                (int) $buyer->id,
                $hadInProduction ? BuyerViolationType::CancelInProduction : BuyerViolationType::ExcessiveCancel,
                order: $order,
                description: $hadInProduction
                    ? 'Membatalkan pesanan setelah produksi dimulai'
                    : 'Membatalkan pesanan',
            );
        } catch (\Throwable $exception) {
            Log::warning('Gagal mencatat pelanggaran buyer saat cancel pesanan', [
                'buyer_id' => (int) $buyer->id,
                'order_id' => (int) $order->id,
                'error' => $exception->getMessage(),
            ]);
        }

        return to_route('orders.show', $order)
            ->with('success', 'Pesanan berhasil dibatalkan.');
    }

    public function reorder(Request $request, Order $order): RedirectResponse
    {
        /** @var User $buyer */
        $buyer = $request->user();

        abort_unless($order->user_id === $buyer->id, 404);

        $order->load([
            'items.product.seller:id,expires_at',
            'items.product.variants:id,product_id',
            'items.product.upJurusanConsignments:id,product_id,status,received_quantity,sold_quantity',
            'items.variant.upJurusanConsignments:id,product_variant_id,status,received_quantity,sold_quantity',
        ]);

        $added = 0;
        $skipped = 0;

        DB::transaction(function () use ($buyer, $order, &$added, &$skipped): void {
            User::query()->whereKey($buyer->id)->lockForUpdate()->first();

            foreach ($order->items as $item) {
                $product = $item->product;
                $variant = $item->variant;

                if ($product === null || $product->status !== ProductStatus::Approved) {
                    $skipped++;

                    continue;
                }

                if ($product->seller_id !== null && SellerSanctionService::isSellerSuspended((int) $product->seller_id)) {
                    $skipped++;

                    continue;
                }

                if ($product->seller !== null && $product->seller->isExpired()) {
                    $skipped++;

                    continue;
                }

                if (ProductVariantSelection::invalidReasons($product, $variant) !== []) {
                    $skipped++;

                    continue;
                }

                $existing = CartItem::query()
                    ->where('user_id', $buyer->id)
                    ->where('product_id', $product->id)
                    ->where('product_variant_id', $variant?->id)
                    ->lockForUpdate()
                    ->first();

                $existingQty = $existing->quantity ?? 0;
                $desiredQty = min(1000, $existingQty + max(1, (int) $item->quantity));

                if (! $product->isPreOrder()) {
                    $availableStock = $product->sellableStock($variant);

                    if ($availableStock <= 0 || $existingQty >= $availableStock) {
                        $skipped++;

                        continue;
                    }

                    $desiredQty = min($desiredQty, $availableStock);
                }

                if (PreOrderRules::invalidReasons($product, $desiredQty) !== []) {
                    $skipped++;

                    continue;
                }

                if ($existing !== null) {
                    $existing->update(['quantity' => $desiredQty]);
                } else {
                    CartItem::query()->create([
                        'user_id' => $buyer->id,
                        'product_id' => $product->id,
                        'product_variant_id' => $variant?->id,
                        'quantity' => $desiredQty,
                    ]);
                }

                $added++;
            }
        });

        if ($added === 0) {
            return back()->with('error', 'Produk dari pesanan ini sudah tidak tersedia untuk dipesan ulang.');
        }

        $code = $order->code ?? "TRX-{$order->id}";
        $message = $skipped > 0
            ? "{$added} produk dari {$code} ditambahkan ke keranjang ({$skipped} produk tidak tersedia)."
            : "{$added} produk dari {$code} ditambahkan ke keranjang.";

        return to_route('cart.index')->with('success', $message);
    }

    /**
     * @return array<string, mixed>
     */
    private function orderPayload(Order $order, ?int $itemLimit = null): array
    {
        $items = $itemLimit === null ? $order->items : $order->items->take($itemLimit);

        return [
            'id' => $order->id,
            'code' => $order->code ?? "TRX-{$order->id}",
            'pickup_location' => $order->pickup_location,
            'status' => OrderSettlementService::statusPayload($order),
            'can_complete' => $order->items->contains(
                fn (OrderItem $item) => $item->status === OrderItemStatus::Sent
                    && $item->payment_status === PaymentStatus::Paid
            ),
            'can_cancel' => $order->items->contains(
                fn (OrderItem $item) => $item->status !== OrderItemStatus::Cancelled
                    && $item->status !== OrderItemStatus::Completed
                    && $item->payment_status !== PaymentStatus::Paid
            ),
            'cancelled_at' => $order->cancelled_at?->toIso8601String(),
            'cancel_reason' => $order->cancel_reason,
            'cancellable_items' => $order->items
                ->filter(fn (OrderItem $item) => $item->status !== OrderItemStatus::Cancelled
                    && $item->status !== OrderItemStatus::Completed
                    && $item->payment_status !== PaymentStatus::Paid)
                ->map(fn (OrderItem $item) => [
                    'id' => $item->id,
                    'name' => $item->displayName(),
                    'quantity' => $item->quantity,
                ])
                ->values()
                ->all(),
            'total_price' => $order->total_price,
            'delivery_fee' => (int) $order->delivery_fee,
            'delivery_fee_min_spend' => $order->delivery_fee_min_spend === null ? null : (int) $order->delivery_fee_min_spend,
            'items_total' => (int) $order->total_price - (int) $order->delivery_fee,
            'payment' => [
                'status' => [
                    'code' => $order->payment_status->value,
                    'label' => $order->payment_status->label(),
                ],
                'method' => [
                    'code' => $order->payment_method->value,
                    'label' => $order->payment_method->label(),
                ],
                'proof_url' => $order->payment_proof_path
                    ? Storage::disk('public')->url($order->payment_proof_path)
                    : null,
                'confirmed_at' => $order->payment_confirmed_at?->toIso8601String(),
                'rejection_reason' => $order->payment_rejection_reason,
            ],
            'items_count' => $order->items_count,
            'items' => $items
                ->map(fn (OrderItem $item) => [
                    'id' => $item->id,
                    'product_name' => $item->product_name,
                    'product_image' => $item->product?->image,
                    'variant_name' => $item->variant_name,
                    'buyer_note' => $item->buyer_note,
                    'price' => $item->price,
                    'quantity' => $item->quantity,
                    'subtotal' => $item->subtotal,
                    'is_pre_order' => $item->is_pre_order,
                    'pre_order_estimate_days' => $item->pre_order_estimate_days,
                    'pre_order_deadline' => $item->pre_order_deadline?->toDateString(),
                    'pre_order_min_quantity' => $item->pre_order_min_quantity,
                    'pre_order_note' => $item->pre_order_note,
                    'status' => [
                        'code' => $item->status->value,
                        'label' => $item->status->label(),
                    ],
                    'payment' => [
                        'status' => [
                            'code' => $item->payment_status->value,
                            'label' => $item->payment_status->label(),
                        ],
                        'method' => [
                            'code' => $item->payment_method->value,
                            'label' => $item->payment_method->label(),
                        ],
                        'confirmed_at' => $item->payment_confirmed_at?->toIso8601String(),
                        'rejection_reason' => $item->payment_rejection_reason,
                    ],
                    'seller' => $this->buyerItemOwnerPayload($item),
                    'seller_user_id' => $item->product->seller_id,
                ])
                ->values()
                ->all(),
            'created_at' => $order->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function activeSanctionPayload(User $buyer): ?array
    {
        $sanction = BuyerSanctionService::activeSanction($buyer);

        if ($sanction === null) {
            return null;
        }

        return [
            'type' => [
                'code' => $sanction->type->value,
                'label' => $sanction->type->label(),
            ],
            'reason' => $sanction->reason,
            'ends_at' => $sanction->ends_at?->toIso8601String(),
        ];
    }

    /**
     * @return array{id: int|null, name: string|null}
     */
    private function buyerItemOwnerPayload(OrderItem $item): array
    {
        return $this->sellerOwnerPayload($item->product);
    }

    /**
     * @return array{
     *     active_count: int,
     *     completed_count: int,
     *     history_count: int,
     *     spent_this_semester: int,
     *     completed_this_semester: int,
     *     favourite_store: string|null,
     *     estimated_minutes_saved: int,
     * }
     */
    private function orderSummaryPayload(User $buyer): array
    {
        $semesterStart = now()->subMonths(6);

        $allOrders = Order::query()
            ->where('user_id', $buyer->id)
            ->get(['id', 'status', 'total_price', 'created_at']);

        $activeCount = $allOrders->filter(fn (Order $order) => $order->status === OrderStatus::Open)->count();
        $completedOrders = $allOrders->filter(fn (Order $order) => $order->status === OrderStatus::Completed);
        $cancelledCount = $allOrders->filter(fn (Order $order) => $order->status === OrderStatus::Cancelled)->count();

        $semesterCompleted = $completedOrders->filter(
            fn (Order $order) => $order->created_at !== null && $order->created_at->greaterThanOrEqualTo($semesterStart),
        );

        $storeCounts = [];

        $nonCancelledIds = $allOrders
            ->filter(fn (Order $order) => $order->status !== OrderStatus::Cancelled)
            ->pluck('id');

        if ($nonCancelledIds->isNotEmpty()) {
            $storeItems = OrderItem::query()
                ->with(['product.seller:id,name', 'product.upJurusan:id,name'])
                ->whereIn('order_id', $nonCancelledIds)
                ->get(['id', 'order_id', 'product_id']);

            foreach ($storeItems->groupBy('order_id') as $orderItems) {
                $seenStores = [];

                foreach ($orderItems as $item) {
                    $owner = $this->buyerItemOwnerPayload($item);
                    $name = $owner['name'];

                    if ($name !== null && ! isset($seenStores[$name])) {
                        $seenStores[$name] = true;
                        $storeCounts[$name] = ($storeCounts[$name] ?? 0) + 1;
                    }
                }
            }
        }

        arsort($storeCounts);
        $favouriteStore = $storeCounts !== [] ? (string) array_key_first($storeCounts) : null;
        $completedThisSemester = $semesterCompleted->count();

        return [
            'active_count' => $activeCount,
            'completed_count' => $completedOrders->count(),
            'history_count' => $completedOrders->count() + $cancelledCount,
            'spent_this_semester' => (int) $semesterCompleted->sum('total_price'),
            'completed_this_semester' => $completedThisSemester,
            'favourite_store' => $favouriteStore,
            'estimated_minutes_saved' => $completedThisSemester * 15,
        ];
    }

    /**
     * @return list<array{seller_id: int, seller_name: string, conversation_id: int|null, unread_count: int, items_summary: string}>
     */
    private function chatSellersPayload(Order $order, User $buyer): array
    {
        $conversationsBySeller = OrderConversation::query()
            ->where('order_id', $order->id)
            ->where('buyer_id', $buyer->id)
            ->withCount([
                'messages as unread_count' => fn ($query) => $query
                    ->whereNull('read_at')
                    ->where('sender_id', '!=', $buyer->id),
            ])
            ->get()
            ->keyBy('seller_id');

        return $this->chatSellersFromConversations($order, $conversationsBySeller);
    }

    /**
     * @param  Collection<int, OrderConversation>  $conversationsBySeller
     * @return list<array{seller_id: int, seller_name: string, conversation_id: int|null, unread_count: int, items_summary: string}>
     */
    private function chatSellersFromConversations(Order $order, Collection $conversationsBySeller): array
    {
        /** @var array<int, array{seller_id: int, seller_name: string, conversation_id: int|null, unread_count: int, items: list<string>}> $grouped */
        $grouped = [];

        foreach ($order->items as $item) {
            $seller = $item->product?->seller;

            if ($seller === null) {
                continue;
            }

            if (! isset($grouped[$seller->id])) {
                $conversation = $conversationsBySeller->get($seller->id);
                $rawUnread = $conversation?->getAttribute('unread_count');

                $grouped[$seller->id] = [
                    'seller_id' => $seller->id,
                    'seller_name' => $seller->name,
                    'conversation_id' => $conversation?->id,
                    'unread_count' => is_numeric($rawUnread) ? (int) $rawUnread : 0,
                    'items' => [],
                ];
            }

            $grouped[$seller->id]['items'][] = $item->displayName();
        }

        return array_values(array_map(function (array $entry): array {
            $items = $entry['items'];
            $summary = match (count($items)) {
                0 => '',
                1 => $items[0],
                2 => implode(', ', $items),
                default => $items[0].' (+'.(count($items) - 1).' lainnya)',
            };

            return [
                'seller_id' => $entry['seller_id'],
                'seller_name' => $entry['seller_name'],
                'conversation_id' => $entry['conversation_id'],
                'unread_count' => $entry['unread_count'],
                'items_summary' => $summary,
            ];
        }, $grouped));
    }
}
