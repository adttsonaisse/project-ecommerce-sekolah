<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Events\AdminNotificationTriggered;
use App\Events\BuyerOrderStateChanged;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\UpJurusan;
use App\Models\User;
use App\Support\NotificationDispatch;
use App\Support\OrderLivenessService;
use App\Support\OrderSettlementService;
use App\Traits\OwnerPayloadHelper;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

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
                'user:id,name,email',
                'items.product:id,name,slug,seller_id,up_jurusan_id',
                'items.product.seller:id,name',
                'items.product.upJurusan:id,name',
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
                ],
                'total_price' => $order->total_price,
                'items_count' => $order->items_count,
                'items' => $order->items
                    ->map(fn (OrderItem $item) => [
                        'id' => $item->id,
                        'product_name' => $item->displayName(),
                        'quantity' => $item->quantity,
                        'subtotal' => $item->subtotal,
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
                    ])
                    ->values()
                    ->all(),
                'created_at' => $order->created_at?->toIso8601String(),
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
