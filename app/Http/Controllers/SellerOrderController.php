<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\StockMovementSource;
use App\Events\OrderItemStatusChanged;
use App\Events\OrderPaymentApproved;
use App\Http\Requests\Seller\UpdateOrderItemStatusRequest;
use App\Models\OrderConversation;
use App\Models\OrderItem;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Support\OrderItemCancellation;
use App\Support\OrderItemFulfillment;
use App\Support\OrderSettlementService;
use App\Support\PaymentTransitionService;
use App\Support\Refunds;
use App\Support\TableDownload;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\Paginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SellerOrderController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $seller */
        $seller = $request->user();

        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::enum(OrderItemStatus::class)],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $search = $validated['q'] ?? null;
        $status = $validated['status'] ?? null;
        $statusValue = $status instanceof OrderItemStatus ? $status->value : $status;
        $perPage = 10;

        $onlineKeys = OrderItem::query()
            ->selectRaw('order_items.id')
            ->selectRaw("'online' as source")
            ->selectRaw('order_items.created_at')
            ->whereHas('product', fn ($q) => $q->where('seller_id', $seller->id));

        $offlineKeys = UpJurusanStockMovement::query()
            ->selectRaw('up_jurusan_stock_movements.id')
            ->selectRaw("'offline' as source")
            ->selectRaw('up_jurusan_stock_movements.created_at')
            ->where('type', 'out')
            ->where('source', StockMovementSource::PosSale)
            ->whereHas('consignment', fn ($q) => $q->where('seller_id', $seller->id));

        if ($search !== null) {
            $escaped = addcslashes($search, '%_\\');
            $onlineKeys->where(function ($q) use ($escaped, $search) {
                $q->orWhere('product_name', 'like', "%{$escaped}%")
                    ->orWhereHas('order.user', fn ($uq) => $uq->where('name', 'like', "%{$escaped}%"))
                    ->when(is_numeric($search), fn ($query) => $query->orWhere('order_id', (int) $search))
                    ->when(str_contains($search, '-'), fn ($query) => $query->orWhereHas('order', fn ($oq) => $oq->where('code', 'like', "%{$escaped}%")));
            });

            $offlineKeys->where(function ($q) use ($escaped) {
                $q->whereHas('consignment.product', fn ($pq) => $pq->where('name', 'like', "%{$escaped}%"))
                    ->orWhereHas('posSale', fn ($sq) => $sq->where('code', 'like', "%{$escaped}%"))
                    ->orWhereHas('user', fn ($uq) => $uq->where('name', 'like', "%{$escaped}%"));
            });
        }

        // Offline rows carry a synthetic "Terjual offline" status, so any
        // explicit status filter applies to online items only.
        if ($statusValue !== null) {
            $onlineKeys->where('status', $statusValue);
            $offlineKeys->whereRaw('0 = 1');
        }

        $mergedKeys = $onlineKeys->unionAll($offlineKeys);

        $paginatedKeys = DB::query()
            ->fromSub($mergedKeys, 'merged')
            ->select('merged.id', 'merged.source', 'merged.created_at')
            ->orderByDesc('merged.created_at')
            ->paginate($perPage);

        $pageRows = $paginatedKeys->getCollection();

        $onlineIds = $pageRows->where('source', 'online')->pluck('id')->map(fn ($id) => (int) $id)->values()->all();
        $offlineIds = $pageRows->where('source', 'offline')->pluck('id')->map(fn ($id) => (int) $id)->values()->all();

        $onlineItems = $onlineIds === []
            ? collect()
            : OrderItem::query()
                ->with([
                    'order:id,code,user_id,created_at,pickup_method,pickup_location,delivery_fee',
                    'refund',
                    'order.user:id,name,class_id',
                    'order.user.schoolClass:id,name',
                    'product:id,name,slug,seller_id,sales_method,stock,up_jurusan_id',
                ])
                ->whereIn('id', $onlineIds)
                ->get()
                ->map(fn (OrderItem $item): array => $this->onlineOrderPayload($item));
        $buyerOrderCounts = $this->buyerOrderCounts(
            $seller,
            $onlineItems->pluck('buyer.id')->filter()->unique()->values()->all(),
        );
        $onlineItems = $onlineItems->map(fn (array $item): array => [
            ...$item,
            'buyer' => [
                ...$item['buyer'],
                'order_count' => $buyerOrderCounts[$item['buyer']['id']] ?? 1,
            ],
        ]);

        $offlineItems = $offlineIds === []
            ? collect()
            : UpJurusanStockMovement::query()
                ->with([
                    'user:id,name',
                    'posSale:id,code',
                    'consignment.product:id,name,slug,seller_id',
                    'consignment.variant:id,name',
                ])
                ->whereIn('id', $offlineIds)
                ->get()
                ->map(fn (UpJurusanStockMovement $movement): array => $this->offlineOrderPayload($movement));

        $items = $onlineItems->concat($offlineItems)
            ->sortByDesc('created_at')
            ->values();

        $orderItems = new LengthAwarePaginator(
            $items,
            $paginatedKeys->total(),
            $perPage,
            $paginatedKeys->currentPage(),
            [
                'path' => Paginator::resolveCurrentPath(),
                'query' => $request->query(),
            ],
        );

        return Inertia::render('seller/orders/index', [
            'orderItems' => $orderItems,
            'statusCounts' => $this->statusCounts($seller),
            'today' => $this->todaySummary($seller),
            'slips' => Inertia::optional(fn (): array => $this->slips($seller)),
            'filters' => [
                'q' => $validated['q'] ?? '',
                'status' => $validated['status'] ?? '',
            ],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        $validated = $request->validate([
            'period' => ['nullable', Rule::in(['today', 'week', 'month'])],
            'detail' => ['nullable', Rule::in(['order', 'item'])],
            'format' => ['nullable', Rule::in(['xlsx', 'csv'])],
        ]);

        $since = match ($validated['period'] ?? 'month') {
            'today' => now(TableDownload::TIMEZONE)->startOfDay()->utc(),
            'week' => now(TableDownload::TIMEZONE)->startOfWeek()->utc(),
            default => now(TableDownload::TIMEZONE)->startOfMonth()->utc(),
        };

        $online = OrderItem::query()
            ->with(['order:id,code,user_id,pickup_method', 'order.user:id,name,class_id', 'order.user.schoolClass:id,name'])
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->where('created_at', '>=', $since)
            ->get()
            ->map(fn (OrderItem $item): array => [
                'code' => $item->order->code ?? "TRX-{$item->order_id}",
                'time' => $item->created_at?->timezone(TableDownload::TIMEZONE)->format('Y-m-d H:i') ?? '',
                'buyer' => $item->order->user->name,
                'class' => $item->order->user->schoolClass->name ?? '',
                'product' => $item->displayName(),
                'quantity' => $item->quantity,
                'total' => $item->subtotal,
                'payment' => $item->payment_status->label(),
                'status' => $item->status->label(),
                'pickup' => $item->order->pickup_method === 'delivery' ? 'Diantar' : 'Ambil sendiri',
            ]);

        $offline = UpJurusanStockMovement::query()
            ->with(['posSale:id,code', 'consignment.product:id,name', 'consignment.variant:id,name'])
            ->where('type', 'out')
            ->where('source', StockMovementSource::PosSale)
            ->whereHas('consignment', fn ($query) => $query->where('seller_id', $seller->id))
            ->where('created_at', '>=', $since)
            ->get()
            ->map(fn (UpJurusanStockMovement $movement): array => [
                'code' => $movement->posSale->code ?? "TRX-OFF-{$movement->id}",
                'time' => $movement->created_at?->timezone(TableDownload::TIMEZONE)->format('Y-m-d H:i') ?? '',
                'buyer' => 'Pembeli offline',
                'class' => '',
                'product' => $movement->consignment->displayName(),
                'quantity' => $movement->quantity,
                'total' => $movement->seller_amount,
                'payment' => PaymentStatus::Paid->label(),
                'status' => 'Terjual offline',
                'pickup' => 'Kasir POS',
            ]);

        $items = $online->concat($offline)->sortByDesc('time')->values();

        if (($validated['detail'] ?? 'item') === 'order') {
            $items = $items->groupBy('code')->map(fn ($group): array => [
                ...$group->first(),
                'product' => $group->map(fn (array $item): string => "{$item['quantity']}x {$item['product']}")->implode('; '),
                'quantity' => (int) $group->sum('quantity'),
                'total' => (int) $group->sum('total'),
                'payment' => $group->pluck('payment')->unique()->implode(', '),
                'status' => $group->pluck('status')->unique()->implode(', '),
            ])->values();
        }

        return TableDownload::make(
            'pesanan-smecart',
            $validated['format'] ?? 'xlsx',
            ['Kode', 'Waktu', 'Pembeli', 'Kelas', 'Produk', 'Jumlah', 'Total', 'Pembayaran', 'Status', 'Pengambilan'],
            array_values($items->map(fn (array $item): array => array_values($item))->all()),
        );
    }

    /**
     * Every order the seller still has to hand over, for the pickup slips.
     *
     * @return list<array<string, mixed>>
     */
    private function slips(User $seller): array
    {
        return array_values(OrderItem::query()
            ->with([
                'order:id,code,user_id,created_at,pickup_method,pickup_location',
                'order.user:id,name,class_id',
                'order.user.schoolClass:id,name',
                'product:id,name,slug,seller_id,sales_method,stock,up_jurusan_id',
            ])
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->whereIn('status', [
                OrderItemStatus::Pending,
                OrderItemStatus::InProduction,
                OrderItemStatus::Ready,
                OrderItemStatus::Packed,
            ])
            ->oldest()
            ->get()
            ->reject(fn (OrderItem $item): bool => $item->product->usesConsignmentStock())
            ->map(fn (OrderItem $item): array => $this->onlineOrderPayload($item))
            ->all());
    }

    public function show(Request $request, OrderItem $orderItem): Response
    {
        /** @var User $seller */
        $seller = $request->user();

        // Ownership-scoped lookup so foreign items 404 instead of 403.
        $orderItem = OrderItem::query()
            ->whereKey($orderItem->id)
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->firstOrFail();

        $orderItem->load([
            'order:id,code,user_id,created_at,cancelled_at,cancel_reason,delivery_fee',
            'order.user:id,name',
            'product:id,name,slug,seller_id,sales_method,category_id',
            'product.category:id,name,slug',
        ]);

        /** @var OrderItem $orderItem */
        $conversation = OrderConversation::query()
            ->where('order_id', $orderItem->order_id)
            ->where('seller_id', $seller->id)
            ->withCount([
                'messages as unread_count' => fn ($query) => $query
                    ->whereNull('read_at')
                    ->where('sender_id', '!=', $seller->id),
            ])
            ->first();

        $rawUnread = $conversation?->getAttribute('unread_count');

        return Inertia::render('seller/orders/show', [
            'orderItem' => [
                'id' => $orderItem->id,
                'code' => $orderItem->order->code ?? "TRX-{$orderItem->order_id}",
                'order_id' => $orderItem->order_id,
                'buyer' => [
                    'id' => $orderItem->order->user->id,
                    'name' => $orderItem->order->user->name,
                ],
                'chat' => [
                    'order_id' => $orderItem->order_id,
                    'seller_id' => $seller->id,
                    'buyer_id' => $orderItem->order->user->id,
                    'buyer_name' => $orderItem->order->user->name,
                    'conversation_id' => $conversation?->id,
                    'unread_count' => is_numeric($rawUnread) ? (int) $rawUnread : 0,
                ],
                'product' => [
                    'id' => $orderItem->product->id,
                    'name' => $orderItem->product->name,
                    'slug' => $orderItem->product->slug,
                    'category' => [
                        'id' => $orderItem->product->category->id,
                        'name' => $orderItem->product->category->name,
                        'slug' => $orderItem->product->category->slug,
                    ],
                ],
                'managed_by_up_jurusan' => $orderItem->product->usesConsignmentStock(),
                'is_pre_order' => $orderItem->is_pre_order,
                'pre_order_estimate_days' => $orderItem->pre_order_estimate_days,
                'pre_order_deadline' => $orderItem->pre_order_deadline?->toDateString(),
                'pre_order_min_quantity' => $orderItem->pre_order_min_quantity,
                'pre_order_note' => $orderItem->pre_order_note,
                'product_name' => $orderItem->product_name,
                'variant_name' => $orderItem->variant_name,
                'buyer_note' => $orderItem->buyer_note,
                'price' => $orderItem->price,
                'quantity' => $orderItem->quantity,
                'subtotal' => $orderItem->subtotal,
                'status' => [
                    'code' => $orderItem->status->value,
                    'label' => $orderItem->status->label(),
                ],
                'payment' => $this->paymentPayload($orderItem),
                'refund' => Refunds::payload($orderItem),
                'created_at' => $orderItem->created_at?->toIso8601String(),
                'cancelled_at' => $orderItem->order->cancelled_at?->toIso8601String(),
                'cancel_reason' => $orderItem->order->cancel_reason,
            ],
        ]);
    }

    public function showOffline(Request $request, UpJurusanStockMovement $movement): Response
    {
        /** @var User $seller */
        $seller = $request->user();

        // Ownership-scoped lookup so foreign movements 404 instead of 403.
        $movement = UpJurusanStockMovement::query()
            ->whereKey($movement->id)
            ->where('type', 'out')
            ->where('source', StockMovementSource::PosSale)
            ->whereHas('consignment', fn ($query) => $query->where('seller_id', $seller->id))
            ->firstOrFail();

        $movement->load([
            'user:id,name',
            'posSale:id,code,created_at',
            'consignment.upJurusan:id,name',
            'consignment.product:id,name,slug,seller_id,category_id',
            'consignment.variant:id,name',
            'consignment.product.category:id,name,slug',
        ]);

        return Inertia::render('seller/orders/show', [
            'orderItem' => $this->offlineOrderDetailPayload($movement),
        ]);
    }

    public function updateStatus(UpdateOrderItemStatusRequest $request, OrderItem $orderItem): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        // Ownership-scoped lookup so foreign items 404 instead of 403.
        $orderItem = OrderItem::query()
            ->whereKey($orderItem->id)
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->firstOrFail();

        $orderItem->loadMissing('product:id,seller_id,sales_method');

        if ($orderItem->product->usesConsignmentStock()) {
            throw ValidationException::withMessages([
                'status' => 'Status pengiriman produk titipan dikelola oleh picket officer UP Jurusan.',
            ]);
        }

        $newStatus = OrderItemStatus::from($request->string('status')->toString());

        DB::transaction(function () use ($orderItem, $newStatus, $seller) {
            /** @var OrderItem $current */
            $current = OrderItem::query()
                ->with(['order:id,user_id', 'order.user:id,name'])
                ->lockForUpdate()
                ->findOrFail($orderItem->id);

            OrderItemFulfillment::assertCanAdvance($current, $newStatus);

            $current->update(['status' => $newStatus]);
            OrderSettlementService::sync($current->order);

            OrderItemStatusChanged::dispatch(
                orderItemId: $current->id,
                orderId: $current->order_id,
                productId: $current->product_id,
                consignmentId: null,
                productName: $current->displayName(),
                sellerName: $seller->name,
                buyerName: $current->order->user->name ?? 'Buyer',
                action: "status diubah ke {$newStatus->label()}",
                picketId: null,
                consignmentStatus: null,
                itemStatus: $newStatus->value,
            );
        });

        return to_route('seller.orders.index')
            ->with('success', 'Status pesanan berhasil diperbarui.');
    }

    public function approvePayment(Request $request, OrderItem $orderItem): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        // Ownership-scoped lookup so foreign items 404 instead of 403.
        $orderItem = OrderItem::query()
            ->whereKey($orderItem->id)
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->firstOrFail();

        $orderItem->load(['product:id,seller_id,up_jurusan_id,sales_method']);

        if ($orderItem->product->usesConsignmentStock()) {
            throw ValidationException::withMessages([
                'payment' => 'Pelunasan produk titipan dikonfirmasi oleh picket officer UP Jurusan.',
            ]);
        }

        PaymentTransitionService::approve($orderItem, $seller);

        $orderItem->loadMissing('order:id,code');

        OrderPaymentApproved::dispatch(
            orderItemId: $orderItem->id,
            orderNumber: $orderItem->order->code ?? "TRX-{$orderItem->order_id}",
            amount: (int) $orderItem->subtotal,
            status: 'approved',
            processedBy: $seller->id,
        );

        return back()->with('success', 'Pelunasan item berhasil dikonfirmasi.');
    }

    public function rejectPayment(Request $request, OrderItem $orderItem): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        $validated = $request->validate([
            'payment_rejection_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        // Ownership-scoped lookup so foreign items 404 instead of 403.
        $orderItem = OrderItem::query()
            ->whereKey($orderItem->id)
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->firstOrFail();

        $orderItem->load(['product:id,seller_id,up_jurusan_id,sales_method']);

        if ($orderItem->product->usesConsignmentStock()) {
            throw ValidationException::withMessages([
                'payment' => 'Penolakan pelunasan produk titipan dikelola oleh picket officer UP Jurusan.',
            ]);
        }

        PaymentTransitionService::reject(
            $orderItem,
            $seller,
            $validated['payment_rejection_reason'] ?? null,
        );

        $orderItem->loadMissing('order:id,code');

        OrderPaymentApproved::dispatch(
            orderItemId: $orderItem->id,
            orderNumber: $orderItem->order->code ?? "TRX-{$orderItem->order_id}",
            amount: (int) $orderItem->subtotal,
            status: 'rejected',
            processedBy: $seller->id,
            rejectionReason: $orderItem->fresh()->payment_rejection_reason,
        );

        return back()->with('success', 'Pembayaran item ditolak.');
    }

    public function cancel(Request $request, OrderItem $orderItem): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        $validated = $request->validate([
            'cancel_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        // Ownership-scoped lookup so foreign items 404 instead of 403.
        $orderItem = OrderItem::query()
            ->whereKey($orderItem->id)
            ->whereHas('product', fn ($query) => $query->where('seller_id', $seller->id))
            ->firstOrFail();

        OrderItemCancellation::cancelItem(
            $orderItem,
            $seller,
            $validated['cancel_reason'] ?? 'Dibatalkan oleh penjual',
        );

        return to_route('seller.orders.index')
            ->with('success', 'Item pesanan berhasil dibatalkan.');
    }

    /**
     * @return array<string, mixed>
     */
    private function onlineOrderPayload(OrderItem $item): array
    {
        return [
            'id' => $item->id,
            'source' => 'online',
            'code' => $item->order->code ?? "TRX-{$item->order_id}",
            'order_id' => $item->order_id,
            'buyer' => [
                'id' => $item->order->user->id,
                'name' => $item->order->user->name,
                'class' => $item->order->user->schoolClass?->name,
            ],
            'product' => [
                'id' => $item->product->id,
                'name' => $item->product->name,
                'slug' => $item->product->slug,
                'stock' => $item->product->usesConsignmentStock() ? null : (int) $item->product->stock,
            ],
            'pickup' => [
                'method' => $item->order->pickup_method,
                'location' => $item->order->pickup_location,
            ],
            'payment_confirmed_at' => $item->payment_confirmed_at?->toIso8601String(),
            'updated_at' => $item->updated_at?->toIso8601String(),
            'managed_by_up_jurusan' => $item->product->usesConsignmentStock(),
            'is_pre_order' => $item->is_pre_order,
            'pre_order_estimate_days' => $item->pre_order_estimate_days,
            'pre_order_deadline' => $item->pre_order_deadline?->toDateString(),
            'pre_order_min_quantity' => $item->pre_order_min_quantity,
            'pre_order_note' => $item->pre_order_note,
            'product_name' => $item->product_name,
            'variant_name' => $item->variant_name,
            'buyer_note' => $item->buyer_note,
            'price' => $item->price,
            'quantity' => $item->quantity,
            'subtotal' => $item->subtotal,
            'status' => [
                'code' => $item->status->value,
                'label' => $item->status->label(),
            ],
            'payment' => $this->paymentPayload($item),
            'refund' => Refunds::payload($item),
            'created_at' => $item->created_at?->toIso8601String(),
            'cancelled_at' => $item->cancelled_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function offlineOrderPayload(UpJurusanStockMovement $movement): array
    {
        return [
            'id' => $movement->id,
            'source' => 'offline',
            'detail_url' => route('seller.orders.offline.show', $movement, absolute: false),
            'code' => $movement->posSale->code ?? "TRX-OFF-{$movement->id}",
            'order_id' => $movement->posSale->code ?? "OFF-{$movement->id}",
            'buyer' => [
                'id' => null,
                'name' => 'Pembeli offline',
                'class' => null,
                'order_count' => null,
            ],
            'product' => [
                'id' => $movement->consignment->product->id,
                'name' => $movement->consignment->product->name,
                'slug' => $movement->consignment->product->slug,
                'stock' => null,
            ],
            'pickup' => [
                'method' => 'pos',
                'location' => null,
            ],
            'payment_confirmed_at' => $movement->created_at?->toIso8601String(),
            'updated_at' => $movement->created_at?->toIso8601String(),
            'managed_by_up_jurusan' => true,
            'is_pre_order' => false,
            'pre_order_estimate_days' => null,
            'pre_order_deadline' => null,
            'pre_order_min_quantity' => null,
            'pre_order_note' => null,
            'product_name' => $movement->consignment->displayName(),
            'price' => $movement->unit_price,
            'quantity' => $movement->quantity,
            'subtotal' => $movement->seller_amount,
            'status' => [
                'code' => OrderItemStatus::Sent->value,
                'label' => 'Terjual offline',
            ],
            'payment' => [
                'status' => [
                    'code' => PaymentStatus::Paid->value,
                    'label' => PaymentStatus::Paid->label(),
                ],
                'method' => [
                    'code' => PaymentMethod::Cash->value,
                    'label' => PaymentMethod::Cash->label(),
                ],
                'confirmed_at' => $movement->created_at?->toIso8601String(),
                'rejection_reason' => null,
            ],
            'created_at' => $movement->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function offlineOrderDetailPayload(UpJurusanStockMovement $movement): array
    {
        return [
            'id' => $movement->id,
            'source' => 'offline',
            'code' => $movement->posSale->code ?? "TRX-OFF-{$movement->id}",
            'order_id' => $movement->posSale->code ?? "OFF-{$movement->id}",
            'buyer' => [
                'id' => null,
                'name' => 'Pembeli offline',
            ],
            'picket' => [
                'id' => $movement->user->id,
                'name' => $movement->user->name,
            ],
            'up_jurusan' => [
                'id' => $movement->consignment->upJurusan->id,
                'name' => $movement->consignment->upJurusan->name,
            ],
            'product' => [
                'id' => $movement->consignment->product->id,
                'name' => $movement->consignment->product->name,
                'slug' => $movement->consignment->product->slug,
                'category' => [
                    'id' => $movement->consignment->product->category->id,
                    'name' => $movement->consignment->product->category->name,
                    'slug' => $movement->consignment->product->category->slug,
                ],
            ],
            'managed_by_up_jurusan' => true,
            'is_pre_order' => false,
            'pre_order_estimate_days' => null,
            'pre_order_deadline' => null,
            'pre_order_min_quantity' => null,
            'pre_order_note' => null,
            'product_name' => $movement->consignment->displayName(),
            'price' => $movement->unit_price,
            'quantity' => $movement->quantity,
            'gross_amount' => $movement->gross_amount,
            'commission_amount' => $movement->commission_amount,
            'seller_amount' => $movement->seller_amount,
            'subtotal' => $movement->seller_amount,
            'status' => [
                'code' => OrderItemStatus::Sent->value,
                'label' => 'Terjual offline',
            ],
            'payment' => [
                'status' => [
                    'code' => PaymentStatus::Paid->value,
                    'label' => PaymentStatus::Paid->label(),
                ],
                'method' => [
                    'code' => PaymentMethod::Cash->value,
                    'label' => PaymentMethod::Cash->label(),
                ],
                'confirmed_at' => $movement->created_at?->toIso8601String(),
                'rejection_reason' => null,
            ],
            'created_at' => $movement->created_at?->toIso8601String(),
        ];
    }

    /**
     * @return array{status: array{code: string, label: string}, method: array{code: string, label: string}, confirmed_at: string|null, rejection_reason: string|null}
     */
    private function paymentPayload(OrderItem $item): array
    {
        return [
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
        ];
    }

    /**
     * Online item counts per status, plus "all" including offline POS sales.
     *
     * @return array<string, int>
     */
    private function statusCounts(User $seller): array
    {
        $online = OrderItem::query()
            ->whereHas('product', fn ($q) => $q->where('seller_id', $seller->id))
            ->groupBy('status')
            ->selectRaw('status, COUNT(*) as total')
            ->pluck('total', 'status');
        $offline = UpJurusanStockMovement::query()
            ->where('type', 'out')
            ->where('source', StockMovementSource::PosSale)
            ->whereHas('consignment', fn ($q) => $q->where('seller_id', $seller->id))
            ->count();

        $counts = ['all' => (int) $online->sum() + $offline];

        foreach (OrderItemStatus::cases() as $status) {
            $counts[$status->value] = (int) ($online[$status->value] ?? 0);
        }

        return $counts;
    }

    /**
     * @return array{orders: int, revenue: int}
     */
    private function todaySummary(User $seller): array
    {
        $start = now()->startOfDay();
        $online = OrderItem::query()
            ->whereHas('product', fn ($q) => $q->where('seller_id', $seller->id))
            ->where('created_at', '>=', $start)
            ->where('status', '!=', OrderItemStatus::Cancelled);
        $offline = UpJurusanStockMovement::query()
            ->where('type', 'out')
            ->where('source', StockMovementSource::PosSale)
            ->whereHas('consignment', fn ($q) => $q->where('seller_id', $seller->id))
            ->where('created_at', '>=', $start);

        return [
            'orders' => (int) (clone $online)->distinct()->count('order_id') + (clone $offline)->count(),
            'revenue' => (int) (clone $online)->where('payment_status', PaymentStatus::Paid)->sum('subtotal')
                + (int) $offline->sum('seller_amount'),
        ];
    }

    /**
     * How many distinct orders each buyer has placed with this seller.
     *
     * @param  array<int, int>  $buyerIds
     * @return array<int, int>
     */
    private function buyerOrderCounts(User $seller, array $buyerIds): array
    {
        if ($buyerIds === []) {
            return [];
        }

        return DB::table('order_items')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->where('products.seller_id', $seller->id)
            ->whereIn('orders.user_id', $buyerIds)
            ->groupBy('orders.user_id')
            ->selectRaw('orders.user_id as buyer_id, COUNT(DISTINCT orders.id) as total')
            ->pluck('total', 'buyer_id')
            ->mapWithKeys(fn ($total, $buyerId) => [(int) $buyerId => (int) $total])
            ->all();
    }
}
