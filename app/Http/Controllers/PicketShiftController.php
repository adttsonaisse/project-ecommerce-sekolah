<?php

namespace App\Http\Controllers;

use App\Enums\NotificationType;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\OrderItem;
use App\Models\OrderRefund;
use App\Models\UpJurusanPosSale;
use App\Models\UpJurusanShift;
use App\Models\User;
use App\Support\NotificationDispatch;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class PicketShiftController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        /** @var User $picket */
        $picket = $request->user();

        return response()->json($this->summary($picket));
    }

    /**
     * Records the counted cash, tells the unit's admin, and signs out so the
     * next officer uses their own account.
     */
    public function end(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'counted_cash' => ['required', 'integer', 'min:0', 'max:1000000000'],
        ], ['counted_cash.required' => 'Isi uang yang dihitung di laci.']);

        /** @var User $picket */
        $picket = $request->user();

        $shift = DB::transaction(function () use ($picket, $validated): UpJurusanShift {
            // Two clicks must not close the same shift twice.
            User::query()->whereKey($picket->id)->lockForUpdate()->first();

            $summary = $this->summary($picket);

            return UpJurusanShift::query()->create([
                'up_jurusan_id' => $picket->up_jurusan_id,
                'user_id' => $picket->id,
                'ended_at' => now(),
                'counted_cash' => (int) $validated['counted_cash'],
                ...$summary,
            ]);
        });

        $this->tellAdmin($picket, $shift);

        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return to_route('login')->with('status', 'Shift selesai. Terima kasih!');
    }

    /**
     * A shift runs from the officer's last closed one, or from the start of
     * the school day.
     *
     * @return array{started_at: Carbon, transactions: int, online_orders: int, expected_cash: int}
     */
    private function summary(User $picket): array
    {
        $dayStart = Carbon::now('Asia/Jakarta')->startOfDay()->utc();
        $lastEnd = UpJurusanShift::query()
            ->where('user_id', $picket->id)
            ->where('up_jurusan_id', $picket->up_jurusan_id)
            ->where('ended_at', '>', $dayStart)
            ->latest('ended_at')
            ->first()?->ended_at;
        $start = $lastEnd ?? $dayStart;

        $sales = UpJurusanPosSale::query()
            ->where('user_id', $picket->id)
            ->where('up_jurusan_id', $picket->up_jurusan_id)
            ->where('created_at', '>=', $start)
            ->get(['id', 'total_amount']);

        // Online orders this officer took the money for at the counter.
        $online = OrderItem::query()
            ->where('payment_confirmed_by', $picket->id)
            ->whereIn('payment_status', [PaymentStatus::Paid, PaymentStatus::Refunded])
            ->where('payment_confirmed_at', '>=', $start)
            ->get(['id', 'order_id', 'subtotal', 'payment_method']);

        // Money they gave back, whenever it came in.
        $refunded = (int) OrderRefund::query()
            ->where('paid_by', $picket->id)
            ->where('paid_at', '>=', $start)
            ->sum('amount');

        return [
            'started_at' => $start,
            'transactions' => $sales->count(),
            'online_orders' => $online->unique('order_id')->count(),
            'expected_cash' => (int) $sales->sum('total_amount')
                + (int) $online->where('payment_method', PaymentMethod::Cash)->sum('subtotal')
                - $refunded,
        ];
    }

    private function tellAdmin(User $picket, UpJurusanShift $shift): void
    {
        $adminId = $picket->upJurusan?->admin_jurusan_id;

        if ($adminId === null) {
            return;
        }

        $rupiah = fn (int $amount): string => 'Rp '.number_format($amount, 0, ',', '.');
        $difference = $shift->counted_cash - $shift->expected_cash;

        NotificationDispatch::toUser($adminId, NotificationType::System->value, "picket-shift:{$shift->id}", [
            'title' => match (true) {
                $difference < 0 => 'Shift selesai, kas kurang '.$rupiah(-$difference),
                $difference > 0 => 'Shift selesai, kas lebih '.$rupiah($difference),
                default => 'Shift selesai, kas sesuai',
            },
            'description' => "{$picket->name} menghitung {$rupiah($shift->counted_cash)} dari {$rupiah($shift->expected_cash)} yang tercatat.",
            'href' => route('admin-jurusan.reports.index', [], false),
        ]);
    }
}
