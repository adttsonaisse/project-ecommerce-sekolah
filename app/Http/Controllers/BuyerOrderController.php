<?php

namespace App\Http\Controllers;

use App\Enums\BuyerViolationType;
use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\OrderConversation;
use App\Models\OrderItem;
use App\Models\User;
use App\Support\BuyerSanctionService;
use App\Support\OrderItemCancellation;
use App\Support\OrderItemFulfillment;
use App\Support\OrderSettlementService;
use App\Traits\OwnerPayloadHelper;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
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

        return Inertia::render('orders/index', [
            'orders' => $orders->through(fn (Order $order) => $this->orderPayload($order, 3)),
            'active_sanction' => $this->activeSanctionPayload($buyer),
        ]);
    }

    public function show(Request $request, Order $order): Response
    {
        /** @var User $buyer */
        $buyer = $request->user();

        abort_unless($order->user_id === $buyer->id, 404);

        $order->load(['items.product.seller:id,name', 'items.product.upJurusan:id,name'])->loadCount('items');

        $payload = $this->orderPayload($order);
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

    /**
     * @return array<string, mixed>
     */
    private function orderPayload(Order $order, ?int $itemLimit = null): array
    {
        $items = $itemLimit === null ? $order->items : $order->items->take($itemLimit);

        return [
            'id' => $order->id,
            'code' => $order->code ?? "TRX-{$order->id}",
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
                    'variant_name' => $item->variant_name,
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

        /** @var array<int, array{seller_id: int, seller_name: string, conversation_id: int|null, unread_count: int, items: list<string>}> $grouped */
        $grouped = [];

        foreach ($order->items as $item) {
            $seller = $item->product->seller;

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
