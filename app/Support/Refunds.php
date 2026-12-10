<?php

namespace App\Support;

use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\RefundStatus;
use App\Enums\UserRole;
use App\Models\OrderItem;
use App\Models\OrderRefund;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Money going back to a buyer for one paid item. Orders are paid in cash,
 * so whoever took the money hands it back and records it here.
 */
class Refunds
{
    /** How long a buyer may still ask after receiving the item. */
    private const int DAYS_TO_ASK = 3;

    /** How long a seller has before the buyer may turn to an admin. */
    private const int DAYS_TO_ANSWER = 2;

    /**
     * @return array{amount: int, reason: string|null, status: array{code: string, label: string}|null, response: string|null, can: array{request: bool, withdraw: bool, escalate: bool, pay: bool, reject: bool}}
     */
    public static function payload(OrderItem $item): array
    {
        $refund = $item->refund;
        $status = $refund?->status;

        return [
            'amount' => $refund !== null && $status === RefundStatus::Paid ? $refund->amount : self::amount($item),
            'reason' => $refund?->reason,
            'status' => $status === null ? null : ['code' => $status->value, 'label' => $status->label()],
            'response' => $refund?->response,
            'can' => [
                'request' => $refund === null && self::isOpenForRequest($item),
                'withdraw' => $status === RefundStatus::Requested,
                'escalate' => $refund !== null && self::canEscalate($refund),
                'pay' => self::canPay($item, $refund),
                'reject' => $status === RefundStatus::Requested,
            ],
        ];
    }

    public static function request(OrderItem $item, string $reason): void
    {
        DB::transaction(function () use ($item, $reason): void {
            $current = OrderItem::query()->with('order')->lockForUpdate()->findOrFail($item->id);

            if (OrderRefund::query()->where('order_item_id', $current->id)->exists()) {
                self::stop('Uang kembali untuk barang ini sudah pernah diajukan.');
            }

            if (! self::isOpenForRequest($current)) {
                self::stop('Uang kembali untuk barang ini tidak bisa diajukan lagi.');
            }

            OrderRefund::query()->create([
                'order_item_id' => $current->id,
                'amount' => self::amount($current),
                'reason' => $reason,
                'status' => RefundStatus::Requested,
            ]);
        });

        $item->loadMissing('order.user:id,name');
        self::tellSeller($item, 'requested', 'Pembeli minta uang kembali', "{$item->order->user->name} · {$item->displayName()}. Alasan: {$reason}");
    }

    public static function withdraw(OrderItem $item): void
    {
        self::change($item, fn (OrderRefund $refund): bool => $refund->status === RefundStatus::Requested, function (OrderRefund $refund): void {
            $refund->delete();
        });
    }

    public static function escalate(OrderItem $item): void
    {
        self::change($item, self::canEscalate(...), function (OrderRefund $refund): void {
            $refund->update(['status' => RefundStatus::Escalated]);
        });

        $item->loadMissing('order.user:id,name');
        NotificationDispatch::toRole(UserRole::Admin->value, 'order', self::key($item, 'escalated'), [
            'title' => 'Uang kembali perlu keputusan',
            'description' => "{$item->order->user->name} · {$item->displayName()}",
            'href' => route('admin.orders.index', ['q' => $item->order->code ?? $item->order_id], false),
        ]);
    }

    public static function reject(OrderItem $item, string $reason): void
    {
        self::change($item, fn (OrderRefund $refund): bool => $refund->status === RefundStatus::Requested, function (OrderRefund $refund) use ($reason): void {
            $refund->update(['status' => RefundStatus::Rejected, 'response' => $reason]);
        });

        self::tellBuyer($item, 'rejected', 'Permintaan uang kembali ditolak', "{$item->displayName()}: {$reason}. Kamu masih bisa minta bantuan admin.");
    }

    /**
     * An admin's answer. The seller still has to hand over the money.
     */
    public static function decide(OrderItem $item, bool $approve, string $reason): void
    {
        self::change($item, fn (OrderRefund $refund): bool => $refund->status === RefundStatus::Escalated, function (OrderRefund $refund) use ($approve, $reason): void {
            $refund->update([
                'status' => $approve ? RefundStatus::Ordered : RefundStatus::Closed,
                'response' => $reason,
            ]);
        });

        if ($approve) {
            self::tellBuyer($item, 'ordered', 'Admin menyetujui uang kembali', "{$item->displayName()}. Ambil uangnya di penjual.");
            self::tellSeller($item, 'ordered', 'Kembalikan uang pembeli', "Admin menyetujui uang kembali untuk {$item->displayName()}. {$reason}");

            return;
        }

        self::tellBuyer($item, 'closed', 'Admin menolak uang kembali', "{$item->displayName()}: {$reason}");
    }

    /**
     * Records that the buyer has the money. Sellers may do so without being
     * asked, for example when they run out of stock.
     */
    public static function pay(OrderItem $item, User $actor, ?string $reason): int
    {
        return DB::transaction(function () use ($item, $actor, $reason): int {
            $current = OrderItem::query()->with('order')->lockForUpdate()->findOrFail($item->id);
            $refund = OrderRefund::query()->where('order_item_id', $current->id)->lockForUpdate()->first();

            if (! self::canPay($current, $refund)) {
                self::stop('Uang untuk barang ini tidak bisa dikembalikan. Muat ulang halaman ini.');
            }

            $why = $refund->reason ?? trim((string) $reason);

            if ($why === '') {
                self::stop('Tulis alasan uangnya dikembalikan.');
            }

            $amount = self::amount($current);

            OrderItemCancellation::refundItem(
                $current,
                $actor,
                'Uang '.self::rupiah($amount)." sudah dikembalikan. {$why}",
                askedByBuyer: $refund !== null,
            );

            OrderRefund::query()->updateOrCreate(['order_item_id' => $current->id], [
                'amount' => $amount,
                'reason' => $why,
                'status' => RefundStatus::Paid,
                'paid_by' => $actor->id,
                'paid_at' => now(),
            ]);

            return $amount;
        });
    }

    /**
     * Whether this person took the money for the item.
     */
    public static function isHandledBy(User $user, OrderItem $item): bool
    {
        $item->loadMissing('product');

        return match ($user->role) {
            UserRole::Seller => $item->product->seller_id === $user->id && ! $item->product->usesConsignmentStock(),
            UserRole::PicketOfficer => in_array($user->up_jurusan_id, PicketScope::unitIds($item), true),
            default => false,
        };
    }

    public static function rupiah(int $amount): string
    {
        return 'Rp '.number_format($amount, 0, ',', '.');
    }

    /**
     * The delivery fee goes back with the last item of an order.
     */
    private static function amount(OrderItem $item): int
    {
        $fee = (int) $item->order->delivery_fee;

        if ($fee > 0) {
            $keepsOthers = OrderItem::query()
                ->where('order_id', $item->order_id)
                ->whereKeyNot($item->id)
                ->where('status', '!=', OrderItemStatus::Cancelled)
                ->exists();

            return $item->subtotal + ($keepsOthers ? 0 : $fee);
        }

        return $item->subtotal;
    }

    private static function isPaid(OrderItem $item): bool
    {
        return $item->payment_status === PaymentStatus::Paid && $item->status !== OrderItemStatus::Cancelled;
    }

    private static function isOpenForRequest(OrderItem $item): bool
    {
        return self::isPaid($item)
            && ($item->status !== OrderItemStatus::Completed
                || ($item->status_changed_at ?? $item->updated_at)?->greaterThan(now()->subDays(self::DAYS_TO_ASK)) === true);
    }

    private static function canPay(OrderItem $item, ?OrderRefund $refund): bool
    {
        return $refund === null
            ? self::isOpenForRequest($item)
            : self::isPaid($item) && $refund->status !== RefundStatus::Closed;
    }

    private static function canEscalate(OrderRefund $refund): bool
    {
        return $refund->status === RefundStatus::Rejected
            || ($refund->status === RefundStatus::Requested
                && $refund->created_at?->lessThanOrEqualTo(now()->subDays(self::DAYS_TO_ANSWER)) === true);
    }

    /**
     * @param  Closure(OrderRefund): bool  $allowed
     * @param  Closure(OrderRefund): void  $change
     */
    private static function change(OrderItem $item, Closure $allowed, Closure $change): void
    {
        DB::transaction(function () use ($item, $allowed, $change): void {
            $refund = OrderRefund::query()->where('order_item_id', $item->id)->lockForUpdate()->first();

            if ($refund === null || ! $allowed($refund)) {
                self::stop('Permintaan uang kembali ini sudah berubah. Muat ulang halaman ini.');
            }

            $change($refund);
        });
    }

    private static function stop(string $message): never
    {
        throw ValidationException::withMessages(['refund' => $message]);
    }

    private static function tellBuyer(OrderItem $item, string $event, string $title, string $description): void
    {
        $item->loadMissing('order');

        NotificationDispatch::toUser($item->order->user_id, 'order', self::key($item, $event), [
            'title' => $title,
            'description' => $description,
            'href' => route('orders.show', $item->order_id, false),
        ]);
    }

    private static function tellSeller(OrderItem $item, string $event, string $title, string $description): void
    {
        $item->loadMissing('product');
        $attributes = ['title' => $title, 'description' => $description];

        if ($item->product->seller_id !== null && ! $item->product->usesConsignmentStock()) {
            NotificationDispatch::toUser($item->product->seller_id, 'order', self::key($item, $event), [
                ...$attributes,
                'href' => route('seller.orders.show', $item->id, false),
            ]);

            return;
        }

        $officers = User::query()
            ->where('role', UserRole::PicketOfficer)
            ->whereIn('up_jurusan_id', PicketScope::unitIds($item))
            ->pluck('id');

        foreach ($officers as $officerId) {
            NotificationDispatch::toUser((int) $officerId, 'order', self::key($item, $event), [
                ...$attributes,
                'href' => route('picket.orders', [], false),
            ]);
        }
    }

    private static function key(OrderItem $item, string $event): string
    {
        return "order-refund:{$item->id}:{$event}:".now()->getTimestampMs();
    }
}
