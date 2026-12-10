<?php

namespace App\Support;

use App\Enums\NotificationType;
use App\Enums\StockMovementSource;
use App\Enums\UserRole;
use App\Models\PicketDuty;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanDailyReport;
use App\Models\UpJurusanPosSale;
use App\Models\UpJurusanSemester;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/** Ends a unit's semester: agreements, payouts, and officer access. */
class SemesterClosing
{
    public static function name(?Carbon $at = null): string
    {
        $at = Carbon::parse($at ?? now())->setTimezone(OpeningHours::TIMEZONE);

        return $at->month >= 7
            ? "Semester ganjil {$at->year}/".($at->year + 1)
            : 'Semester genap '.($at->year - 1)."/{$at->year}";
    }

    public static function start(UpJurusan $unit): Carbon
    {
        return UpJurusanSemester::lastClosedAt($unit->id) ?? Carbon::parse($unit->created_at);
    }

    /**
     * @return array{revenue: int, transactions: int, items_sold: int, reports: int, agreements: int, unpaid: int, pending_reports: int}
     */
    public static function summary(UpJurusan $unit): array
    {
        $start = self::start($unit);
        $movements = ReportAggregationService::upSalesMovementsQuery($unit->id, from: $start)->get();

        return [
            'revenue' => ReportAggregationService::upRevenueFromMovements($movements),
            'transactions' => $movements->pluck('up_jurusan_pos_sale_id')->filter()->unique()->count()
                + $movements->where('source', StockMovementSource::OnlineOrder)->pluck('order_id')->filter()->unique()->count(),
            'items_sold' => (int) $movements->where('source', '!=', StockMovementSource::DeliveryFee)->sum('quantity'),
            'reports' => UpJurusanDailyReport::query()
                ->where('up_jurusan_id', $unit->id)
                ->where('submitted_at', '>=', $start)
                ->count(),
            'agreements' => UpJurusanConsignment::query()
                ->where('up_jurusan_id', $unit->id)
                ->whereIn('status', ActorLifecycle::openConsignmentStatuses())
                ->count(),
            'unpaid' => array_sum(self::unpaid($unit)),
            'pending_reports' => self::pendingReports($unit),
        ];
    }

    public static function close(UpJurusan $unit, User $admin): UpJurusanSemester
    {
        /** @var array{0: UpJurusanSemester, 1: list<User>} $result */
        $result = DB::transaction(function () use ($unit, $admin): array {
            /** @var UpJurusan $locked */
            $locked = UpJurusan::query()->lockForUpdate()->findOrFail($unit->id);

            if (ActorLifecycle::upJurusanHasActiveOrderItems($locked)) {
                throw ValidationException::withMessages([
                    'confirm' => 'Masih ada pesanan yang berjalan. Selesaikan dulu sebelum menutup semester.',
                ]);
            }

            $summary = self::summary($locked);

            if ($summary['pending_reports'] > 0) {
                throw ValidationException::withMessages([
                    'confirm' => "{$summary['pending_reports']} laporan hari ini belum dikirim petugas.",
                ]);
            }

            UpJurusanConsignment::query()
                ->where('up_jurusan_id', $locked->id)
                ->whereIn('status', ActorLifecycle::openConsignmentStatuses())
                ->get()
                ->each(fn (UpJurusanConsignment $consignment) => ConsignmentTransitionService::end($consignment, 'Semester ditutup.', $admin));

            foreach (self::unpaid($locked) as $consignmentId => $amount) {
                self::payOut(UpJurusanConsignment::query()->findOrFail($consignmentId), $admin, $amount);
            }

            $officers = User::query()
                ->where('role', UserRole::PicketOfficer)
                ->where('up_jurusan_id', $locked->id)
                ->get();

            foreach ($officers as $officer) {
                $officer->forceFill(['up_jurusan_id' => null])->save();
                PicketDuty::query()->where('user_id', $officer->id)->delete();
            }

            // Nobody is left to prepare online orders.
            $locked->pauseSales(null, 'Semester sudah selesai.');

            return [UpJurusanSemester::query()->create([
                'up_jurusan_id' => $locked->id,
                'closed_by' => $admin->id,
                'name' => self::name(),
                'closed_at' => now(),
                'summary' => $summary,
            ]), array_values($officers->all())];
        });

        [$semester, $officers] = $result;

        foreach ($officers as $officer) {
            UserSessions::signOut($officer);
        }

        NotificationDispatch::toRole(UserRole::Admin->value, NotificationType::System->value, "semester-closed:{$semester->id}", [
            'title' => "{$unit->name} menutup {$semester->name}",
            'description' => 'Omzet Rp '.number_format($semester->summary['revenue'], 0, ',', '.')
                ." dari {$semester->summary['transactions']} transaksi, {$semester->summary['reports']} laporan harian.",
            'href' => route('dashboard', [], false),
        ]);

        return $semester;
    }

    private static function payOut(UpJurusanConsignment $consignment, User $admin, int $amount): void
    {
        $payout = ConsignmentPayoutService::execute($consignment, $admin, $amount, 'Tutup semester');
        $rupiah = 'Rp '.number_format($payout->amount, 0, ',', '.');

        NotificationDispatch::toUser($consignment->seller_id, NotificationType::Payment->value, "seller-payout:{$payout->id}", [
            'title' => "Pencairan titipan {$consignment->displayName()} {$rupiah}",
            'description' => "Pencairan sebesar {$rupiah} — Tutup semester",
            'href' => route('seller.consignments.index', absolute: false),
        ]);
    }

    /**
     * Amount still owed to sellers, by consignment.
     *
     * @return array<int, int>
     */
    private static function unpaid(UpJurusan $unit): array
    {
        $ids = UpJurusanConsignment::query()->where('up_jurusan_id', $unit->id)->pluck('id')->all();

        if ($ids === []) {
            return [];
        }

        $earned = MoneyCalculationService::sellerEarningsMap($ids);
        $paid = MoneyCalculationService::paidPayoutMap($ids);
        $unpaid = [];

        foreach ($ids as $id) {
            $amount = ($earned[$id] ?? 0) - ($paid[$id] ?? 0);

            if ($amount > 0) {
                $unpaid[$id] = $amount;
            }
        }

        return $unpaid;
    }

    /**
     * Officers who sold something today without sending today's report. Older
     * reports can no longer be sent, so they do not hold the closing up.
     */
    private static function pendingReports(UpJurusan $unit): int
    {
        $today = now()->toDateString();
        $sellers = UpJurusanPosSale::query()
            ->where('up_jurusan_id', $unit->id)
            ->whereDate('created_at', $today)
            ->distinct()
            ->pluck('user_id');
        $reported = UpJurusanDailyReport::query()
            ->where('up_jurusan_id', $unit->id)
            ->whereDate('report_date', $today)
            ->pluck('user_id');

        return $sellers->diff($reported)->count();
    }
}
