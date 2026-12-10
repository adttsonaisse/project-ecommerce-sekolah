<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\RefundStatus;
use App\Enums\UserRole;
use App\Events\AdminNotificationTriggered;
use App\Events\BuyerOrderStateChanged;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderRefund;
use App\Models\UpJurusan;
use App\Models\User;
use App\Support\NotificationDispatch;
use App\Support\OrderLivenessService;
use App\Support\OrderSettlementService;
use App\Support\TableDownload;
use App\Traits\OwnerPayloadHelper;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminOrderController extends Controller
{
    use OwnerPayloadHelper;

    public function cancel(Request $request, Order $order): RedirectResponse
    {
        /** @var User $admin */
        $admin = $request->user();
        $this->authorize('forceCancel', $order);

        $validated = $request->validate([
            'cancel_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        OrderLivenessService::forceCancel(
            $order,
            $admin,
            $validated['cancel_reason'] ?? 'Dibatalkan oleh admin',
        );

        BuyerOrderStateChanged::dispatch(
            orderId: $order->id,
            state: 'cancelled_admin',
            reason: $validated['cancel_reason'] ?? null,
        );

        AdminNotificationTriggered::dispatch(
            adminId: $admin->id,
            type: 'order',
            title: "Pesanan {$order->code} dibatalkan",
            description: 'Total: Rp '.number_format($order->total_price, 0, ',', '.').(($validated['cancel_reason'] ?? null) !== null ? ' Alasan: '.$validated['cancel_reason'] : ''),
            href: route('admin.orders.index', false),
            data: [
                'order_id' => $order->id,
                'buyer_name' => $order->user->name,
                'reason' => $validated['cancel_reason'] ?? null,
            ]
        );

        return back()->with('success', 'Pesanan berhasil dibatalkan.');
    }

    public function forceComplete(Request $request, Order $order): RedirectResponse
    {
        /** @var User $admin */
        $admin = $request->user();
        $this->authorize('forceComplete', $order);

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        OrderLivenessService::forceComplete(
            $order,
            $admin,
            $validated['reason'] ?? 'Diselesaikan paksa oleh admin',
        );

        BuyerOrderStateChanged::dispatch(
            orderId: $order->id,
            state: 'completed_admin',
            reason: $validated['reason'] ?? null,
        );

        AdminNotificationTriggered::dispatch(
            adminId: $admin->id,
            type: 'order',
            title: "Pesanan {$order->code} diselesaikan paksa",
            description: 'Total: Rp '.number_format($order->total_price, 0, ',', '.').(($validated['reason'] ?? null) !== null ? ' Alasan: '.$validated['reason'] : ''),
            href: route('admin.orders.index', false),
            data: [
                'order_id' => $order->id,
                'buyer_name' => $order->user->name,
                'reason' => $validated['reason'] ?? null,
            ]
        );

        return back()->with('success', 'Pesanan berhasil diselesaikan oleh admin.');
    }

    public function markReview(Request $request, Order $order): RedirectResponse
    {
        /** @var User $admin */
        $admin = $request->user();
        $this->authorize('markManualReview', $order);

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $reason = $validated['reason'] ?? null;

        OrderLivenessService::markRequiresManualReview(
            $order,
            $admin,
            $reason,
        );

        $order->loadMissing([
            'items.product:id,seller_id,up_jurusan_id',
            'user:id,name',
        ]);

        NotificationDispatch::notifyItemSellers(
            $order->items,
            'order',
            fn (OrderItem $item) => "seller-manual-review:{$item->id}",
            fn (OrderItem $item) => [
                'href' => route('seller.orders.show', $item->id, false),
                'title' => "Pesanan {$item->displayName()} butuh peninjauan manual",
                'description' => 'Ditandai admin butuh peninjauan manual.'.(($reason !== null && $reason !== '') ? " Alasan: {$reason}" : ''),
                'data' => [
                    'order_id' => $order->id,
                    'order_item_id' => $item->id,
                    'reason' => $reason,
                    'source' => 'manual_review',
                ],
            ],
        );

        NotificationDispatch::toUser(
            (int) $order->user_id,
            'order',
            "buyer-manual-review:{$order->id}",
            [
                'href' => route('orders.show', $order->id, false),
                'title' => "Pesanan #{$order->id} butuh peninjauan manual",
                'description' => 'Pesananmu ditandai admin butuh peninjauan manual.'.(($reason !== null && $reason !== '') ? " Alasan: {$reason}" : ''),
                'data' => [
                    'order_id' => $order->id,
                    'reason' => $reason,
                    'source' => 'manual_review',
                ],
            ],
        );

        // Items without a seller are UP-managed: notify the UP side (serving
        // pickets + owning admin jurusan), mirroring the forceComplete
        // pattern, instead of staying silent.
        $this->notifyUpSideOfManualReview($order->items, $order->id, $reason);

        return back()->with('success', 'Pesanan ditandai butuh peninjauan manual.');
    }

    public function index(Request $request): Response
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:255'],
            'liveness' => ['nullable', 'string', Rule::in(OrderLivenessService::filterValues())],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $query = Order::query()
            ->with([
                'user:id,name,email,class_id',
                'user.schoolClass:id,name',
                'items.product:id,name,slug,image,seller_id,up_jurusan_id',
                'items.product.seller:id,name',
                'items.product.upJurusan:id,name',
                'items.refund',
            ])
            ->withCount('items');

        if ($search = $validated['q'] ?? null) {
            $escaped = addcslashes($search, '%_\\');
            $query->where(function ($q) use ($search, $escaped) {
                $looksLikeCode = str_contains($search, '-');

                $q->when(is_numeric($search), fn ($query) => $query->where('id', (int) $search))
                    ->when($looksLikeCode, fn ($query) => $query->orWhere('code', 'like', "%{$escaped}%"))
                    ->orWhereHas('user', fn ($user) => $user
                        ->where('name', 'like', "%{$escaped}%")
                        ->orWhere('email', 'like', "%{$escaped}%"))
                    ->orWhereHas('items', fn ($item) => $item
                        ->where('product_name', 'like', "%{$escaped}%"));
            });
        }

        OrderLivenessService::applyFilter($query, $validated['liveness'] ?? null);

        $orders = $query->latest()->paginate(10)->withQueryString();

        OrderLivenessService::primeForOrders($orders->getCollection());

        return Inertia::render('admin/orders/index', [
            'orders' => $orders->through(fn (Order $order) => [
                'id' => $order->id,
                'code' => $order->code ?? "TRX-{$order->id}",
                'status' => OrderSettlementService::statusPayload($order),
                'liveness' => [
                    'code' => OrderLivenessService::livenessLabel($order),
                    'reasons' => OrderLivenessService::stuckReasonsFor($order),
                    'requires_manual_review' => (bool) $order->requires_manual_review,
                    'requires_manual_review_reason' => $order->requires_manual_review_reason,
                    'stuck_detected_at' => $order->stuck_detected_at?->toIso8601String(),
                    'expires_at' => $order->expires_at?->toIso8601String(),
                ],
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
                'buyer' => [
                    'id' => $order->user->id,
                    'name' => $order->user->name,
                    'email' => $order->user->email,
                    'class' => $order->user->schoolClass?->name,
                ],
                'total_price' => $order->total_price,
                'delivery_fee' => (int) $order->delivery_fee,
                'pickup_location' => $order->pickup_location,
                'cancelled_at' => $order->cancelled_at?->toIso8601String(),
                'cancel_reason' => $order->cancel_reason,
                'can' => [
                    'cancel' => ! $order->status->isTerminal(),
                    'complete' => $order->items->contains(
                        fn (OrderItem $item) => $item->status === OrderItemStatus::Sent
                            && $item->payment_status === PaymentStatus::Paid,
                    ),
                    'review' => ! $order->status->isTerminal() && ! $order->requires_manual_review,
                ],
                'items_count' => $order->items_count,
                'items' => $order->items
                    ->map(fn (OrderItem $item) => [
                        'id' => $item->id,
                        'product_name' => $item->displayName(),
                        'quantity' => $item->quantity,
                        'subtotal' => $item->subtotal,
                        'image' => $item->product->image,
                        'status_changed_at' => $item->status_changed_at?->toIso8601String(),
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
                        ],
                        'seller' => $this->adminItemOwnerPayload($item),
                        'refund' => $item->refund === null ? null : [
                            'status' => ['code' => $item->refund->status->value, 'label' => $item->refund->status->label()],
                            'amount' => $item->refund->amount,
                            'reason' => $item->refund->reason,
                            'response' => $item->refund->response,
                        ],
                    ])
                    ->values()
                    ->all(),
                'created_at' => $order->created_at?->toIso8601String(),
            ]),
            'refundQueue' => OrderRefund::query()
                ->with(['orderItem:id,order_id,product_name,variant_name', 'orderItem.order:id,code,user_id', 'orderItem.order.user:id,name'])
                ->where('status', RefundStatus::Escalated)
                ->oldest('updated_at')
                ->limit(20)
                ->get()
                ->map(fn (OrderRefund $refund): array => [
                    'id' => $refund->id,
                    'order_id' => $refund->orderItem->order_id,
                    'code' => $refund->orderItem->order->code ?? "TRX-{$refund->orderItem->order_id}",
                    'product' => $refund->orderItem->displayName(),
                    'buyer' => $refund->orderItem->order->user->name,
                    'amount' => $refund->amount,
                ]),
            'filters' => [
                'q' => $validated['q'] ?? '',
                'liveness' => $validated['liveness'] ?? '',
            ],
            'livenessOptions' => collect(OrderLivenessService::filterValues())
                ->map(fn (string $value) => [
                    'code' => $value,
                    'label' => match ($value) {
                        'active' => 'Aktif',
                        'expired' => 'Expired unpaid',
                        'stuck' => 'Stuck',
                        'requires_action' => 'Butuh tindakan',
                        default => $value,
                    },
                ])
                ->values()
                ->all(),
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        /** @var array{period?: string|null, statuses?: list<string>|null, rows?: string|null, format?: string|null} $validated */
        $validated = $request->validate([
            'period' => ['nullable', 'in:today,month,all'],
            'statuses' => ['nullable', 'array'],
            'statuses.*' => [Rule::enum(OrderStatus::class)],
            'rows' => ['nullable', 'in:order,item'],
            'format' => ['nullable', 'in:xlsx,csv'],
        ]);

        $since = match ($validated['period'] ?? 'month') {
            'today' => now(TableDownload::TIMEZONE)->startOfDay()->utc(),
            'all' => null,
            default => now(TableDownload::TIMEZONE)->startOfMonth()->utc(),
        };
        $statuses = $validated['statuses'] ?? OrderStatus::values();

        // The status shown to people is derived from the items, so the
        // filter runs on that same value instead of the stored column.
        $orders = Order::query()
            ->with(['user:id,name,email', 'items.product.seller:id,name', 'items.product.upJurusan:id,name'])
            ->when($since !== null, fn ($query) => $query->where('created_at', '>=', $since))
            ->latest()
            ->get()
            ->filter(fn (Order $order): bool => in_array(
                OrderSettlementService::statusPayload($order)['code'],
                $statuses,
                true,
            ));

        $format = $validated['format'] ?? 'xlsx';

        if (($validated['rows'] ?? 'order') === 'item') {
            return TableDownload::make(
                'export-pesanan-item',
                $format,
                ['Kode', 'Waktu', 'Pembeli', 'Produk', 'Penjual', 'Jumlah', 'Subtotal', 'Status', 'Pembayaran'],
                array_values($orders->flatMap(fn (Order $order) => $order->items->map(fn (OrderItem $item): array => [
                    $order->code ?? "TRX-{$order->id}",
                    $order->created_at?->timezone(TableDownload::TIMEZONE)->format('Y-m-d H:i'),
                    $order->user->name,
                    $item->displayName(),
                    $this->adminItemOwnerPayload($item)['name'],
                    $item->quantity,
                    $item->subtotal,
                    $item->status->label(),
                    $item->payment_status->label(),
                ])->all())->all()),
            );
        }

        return TableDownload::make(
            'export-pesanan',
            $format,
            ['Kode', 'Waktu', 'Pembeli', 'Email', 'Jumlah item', 'Ongkir', 'Total', 'Status', 'Pembayaran'],
            array_values($orders->map(fn (Order $order): array => [
                $order->code ?? "TRX-{$order->id}",
                $order->created_at?->timezone(TableDownload::TIMEZONE)->format('Y-m-d H:i'),
                $order->user->name,
                $order->user->email,
                $order->items->sum('quantity'),
                (int) $order->delivery_fee,
                $order->total_price,
                OrderSettlementService::statusPayload($order)['label'],
                $order->payment_status->label(),
            ])->all()),
        );
    }

    /**
     * @return array{id: int|null, name: string|null}
     */
    private function adminItemOwnerPayload(OrderItem $item): array
    {
        return $this->sellerOwnerPayload($item->product);
    }

    /**
     * Items without a seller are UP-managed: tell the UP side instead of
     * staying silent. Recipients follow the forceComplete pattern (every
     * picket serving the UP plus the owning admin jurusan), keyed per item
     * so retries stay idempotent.
     *
     * @param  iterable<int, OrderItem>  $items
     */
    private function notifyUpSideOfManualReview(iterable $items, int $orderId, ?string $reason): void
    {
        $suffix = ($reason !== null && $reason !== '') ? " Alasan: {$reason}" : '';

        foreach ($items as $item) {
            if ($item->product->seller_id !== null) {
                continue;
            }

            $upJurusanId = $item->product->up_jurusan_id;

            if ($upJurusanId === null) {
                Log::warning('No UP owner found for manual-review item', [
                    'order_item_id' => $item->id,
                ]);

                continue;
            }

            $picketIds = User::query()
                ->where('role', UserRole::PicketOfficer->value)
                ->where('up_jurusan_id', $upJurusanId)
                ->orderBy('id')
                ->pluck('id');

            foreach ($picketIds as $picketId) {
                NotificationDispatch::toUser(
                    (int) $picketId,
                    'order',
                    "up-manual-review:{$item->id}",
                    [
                        'href' => route('picket.orders', absolute: false),
                        'title' => "Pesanan {$item->displayName()} butuh peninjauan manual",
                        'description' => 'Ditandai admin butuh peninjauan manual.'.$suffix,
                        'data' => [
                            'order_id' => $orderId,
                            'order_item_id' => $item->id,
                            'up_jurusan_id' => $upJurusanId,
                            'reason' => $reason,
                            'source' => 'manual_review',
                        ],
                    ],
                );
            }

            $ownerId = UpJurusan::query()->whereKey($upJurusanId)->value('admin_jurusan_id');

            if ($ownerId === null) {
                Log::warning('No admin jurusan owner found for manual-review item', [
                    'order_item_id' => $item->id,
                    'up_jurusan_id' => $upJurusanId,
                ]);

                continue;
            }

            NotificationDispatch::toUser(
                (int) $ownerId,
                'order',
                "up-manual-review:{$item->id}",
                [
                    'href' => route('admin-jurusan.dashboard', absolute: false),
                    'title' => "Pesanan {$item->displayName()} butuh peninjauan manual",
                    'description' => 'Ditandai admin butuh peninjauan manual.'.$suffix,
                    'data' => [
                        'order_id' => $orderId,
                        'order_item_id' => $item->id,
                        'up_jurusan_id' => $upJurusanId,
                        'reason' => $reason,
                        'source' => 'manual_review',
                    ],
                ],
            );
        }
    }
}
