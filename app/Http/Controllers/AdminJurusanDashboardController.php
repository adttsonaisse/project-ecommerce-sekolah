<?php

namespace App\Http\Controllers;

use App\Enums\ProductFulfillmentType;
use App\Enums\ProductStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Models\Product;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanDailyReport;
use App\Models\UpJurusanPosSale;
use App\Models\User;
use App\Support\ReportAggregationService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

class AdminJurusanDashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();

        $upJurusan = UpJurusan::query()
            ->with([
                'picketOfficers:id,name,email,phone,class_id,up_jurusan_id,created_at',
                'picketOfficers.schoolClass:id,name',
            ])
            ->where('admin_jurusan_id', $adminJurusan->id)
            ->first(['id', 'name', 'description', 'admin_jurusan_id']);

        $consignments = UpJurusanConsignment::query()
            ->whereHas('upJurusan', fn ($query) => $query->where('admin_jurusan_id', $adminJurusan->id));
        $pendingRequests = (clone $consignments)
            ->where('status', UpJurusanConsignmentStatus::PendingApproval)
            ->count();
        $awaitingReceive = (clone $consignments)
            ->where('status', UpJurusanConsignmentStatus::Approved)
            ->whereColumn('received_quantity', '<', 'requested_quantity')
            ->count();
        $pendingRows = (clone $consignments)
            ->with(['seller:id,name', 'product:id,name,price', 'variant:id,name,price', 'upJurusan:id,name'])
            ->where('status', UpJurusanConsignmentStatus::PendingApproval)
            ->oldest()
            ->limit(5)
            ->get();
        $resolvedRows = $pendingRows->count() < 5
            ? (clone $consignments)
                ->with(['seller:id,name', 'product:id,name,price', 'variant:id,name,price', 'upJurusan:id,name'])
                ->where('status', '!=', UpJurusanConsignmentStatus::PendingApproval)
                ->latest()
                ->limit(5 - $pendingRows->count())
                ->get()
            : collect();

        $todaySales = $upJurusan === null
            ? 0
            : ReportAggregationService::upTodaySales((int) $upJurusan->id);

        $todayTransactions = 0;
        $monthRevenue = 0;
        $weeklyRevenue = $this->emptyWeekSeries();
        $lowStockProducts = [];

        if ($upJurusan !== null) {
            $today = now()->toDateString();
            $todayPosSalesCount = UpJurusanPosSale::query()
                ->where('up_jurusan_id', $upJurusan->id)
                ->whereDate('created_at', $today)
                ->count();
            $todayOnlineOrdersCount = (int) ReportAggregationService::upSalesMovementsQuery((int) $upJurusan->id, date: $today)
                ->whereNotNull('order_id')
                ->distinct('order_id')
                ->count('order_id');
            $todayTransactions = $todayPosSalesCount + $todayOnlineOrdersCount;

            $monthMovements = ReportAggregationService::upSalesMovementsQuery(
                (int) $upJurusan->id,
                from: now()->startOfMonth(),
                to: now()->endOfDay(),
            )->get(['up_jurusan_consignment_id', 'gross_amount', 'commission_amount']);
            $monthRevenue = ReportAggregationService::upRevenueFromMovements($monthMovements);

            $weeklyRevenue = $this->weeklyRevenueSeries((int) $upJurusan->id);
            $lowStockProducts = $this->lowStockProducts((int) $upJurusan->id);
        }

        $reportStatus = $this->reportStatus($upJurusan);
        $picket = $upJurusan?->picketOfficers->first();
        $picketTodayCash = ($upJurusan !== null && $picket !== null)
            ? (int) UpJurusanPosSale::query()
                ->where('up_jurusan_id', $upJurusan->id)
                ->where('user_id', $picket->id)
                ->whereDate('created_at', now()->toDateString())
                ->sum('total_amount')
            : 0;

        return Inertia::render('admin-jurusan/dashboard', [
            'dashboard' => [
                'up_jurusan' => $upJurusan ? [
                    'id' => $upJurusan->id,
                    'name' => $upJurusan->name,
                    'description' => $upJurusan->description,
                ] : null,
                'today_sales' => $todaySales,
                'today_transactions' => $todayTransactions,
                'month_revenue' => $monthRevenue,
                'pending_requests' => $pendingRequests,
                'awaiting_receive' => $awaitingReceive,
                'report_status' => $reportStatus,
                'weekly_revenue' => $weeklyRevenue,
                'picket_officer' => $picket ? [
                    'id' => $picket->id,
                    'name' => $picket->name,
                    'email' => $picket->email,
                    'phone' => $picket->phone,
                    'class_name' => $picket->schoolClass?->name,
                    'today_cash' => $picketTodayCash,
                    'submitted_at' => $reportStatus['submitted_at'],
                ] : null,
                'low_stock_products' => $lowStockProducts,
                'recent_requests' => $pendingRows
                    ->concat($resolvedRows)
                    ->map(fn (UpJurusanConsignment $consignment) => [
                        'id' => $consignment->id,
                        'seller_name' => $consignment->seller->name,
                        'product_name' => $consignment->displayName(),
                        'up_jurusan_name' => $consignment->upJurusan->name,
                        'requested_quantity' => $consignment->requested_quantity,
                        'unit_price' => $consignment->unitPrice(),
                        'href' => route('admin-jurusan.consignments.show', $consignment, absolute: false),
                        'status' => [
                            'code' => $consignment->status->value,
                            'label' => $consignment->status->label(),
                        ],
                    ])
                    ->all(),
            ],
        ]);
    }

    /**
     * @return list<array{day: string, date: string, revenue: int, is_today: bool, is_future: bool}>
     */
    private function weeklyRevenueSeries(int $upJurusanId): array
    {
        $monday = now()->startOfWeek(Carbon::MONDAY);
        $friday = $monday->copy()->addDays(4)->endOfDay();
        $todayString = now()->toDateString();

        $movements = ReportAggregationService::upSalesMovementsQuery(
            $upJurusanId,
            from: $monday,
            to: $friday,
        )->get(['up_jurusan_consignment_id', 'gross_amount', 'commission_amount', 'created_at']);

        $byDate = $movements->groupBy(fn ($m) => Carbon::parse($m->created_at)->toDateString());
        $dayNames = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'];
        $rows = [];

        for ($i = 0; $i < 5; $i++) {
            $dayDate = $monday->copy()->addDays($i);
            $dateKey = $dayDate->toDateString();
            $dayMovements = $byDate->get($dateKey, collect());

            $rows[] = [
                'day' => $dayNames[$i],
                'date' => $dateKey,
                'revenue' => ReportAggregationService::upRevenueFromMovements($dayMovements),
                'is_today' => $dateKey === $todayString,
                'is_future' => $dateKey > $todayString,
            ];
        }

        return $rows;
    }

    /**
     * @return list<array{day: string, date: string, revenue: int, is_today: bool, is_future: bool}>
     */
    private function emptyWeekSeries(): array
    {
        $monday = now()->startOfWeek(Carbon::MONDAY);
        $todayString = now()->toDateString();
        $dayNames = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'];
        $rows = [];

        for ($i = 0; $i < 5; $i++) {
            $dateKey = $monday->copy()->addDays($i)->toDateString();
            $rows[] = [
                'day' => $dayNames[$i],
                'date' => $dateKey,
                'revenue' => 0,
                'is_today' => $dateKey === $todayString,
                'is_future' => $dateKey > $todayString,
            ];
        }

        return $rows;
    }

    /**
     * @return list<array{id: int, name: string, stock: int, max_stock: int, level: 'critical'|'low'|'ok'}>
     */
    private function lowStockProducts(int $upJurusanId): array
    {
        $products = Product::query()
            ->where('up_jurusan_id', $upJurusanId)
            ->whereNull('seller_id')
            ->where('status', ProductStatus::Approved)
            ->where('fulfillment_type', ProductFulfillmentType::ReadyStock)
            ->orderBy('stock')
            ->limit(4)
            ->get(['id', 'name', 'stock']);

        $maxStock = max(25, (int) $products->max('stock'));

        return $products
            ->map(function (Product $product) use ($maxStock): array {
                $stock = (int) $product->stock;
                $level = $stock <= 3 ? 'critical' : ($stock <= 12 ? 'low' : 'ok');

                return [
                    'id' => $product->id,
                    'name' => $product->name,
                    'stock' => $stock,
                    'max_stock' => $maxStock,
                    'level' => $level,
                ];
            })
            ->all();
    }

    /**
     * @return array{code: string, label: string, picket_name: string|null, submitted_at: string|null}
     */
    private function reportStatus(?UpJurusan $upJurusan): array
    {
        $picket = $upJurusan?->picketOfficers->first();

        if ($picket === null) {
            return [
                'code' => 'no_picket',
                'label' => 'Belum ada picket',
                'picket_name' => null,
                'submitted_at' => null,
            ];
        }

        $report = UpJurusanDailyReport::query()
            ->where('up_jurusan_id', $upJurusan->id)
            ->where('user_id', $picket->id)
            ->whereDate('report_date', now()->toDateString())
            ->whereNotNull('submitted_at')
            ->first(['submitted_at']);

        return [
            'code' => $report === null ? 'not_submitted' : 'submitted',
            'label' => $report === null ? 'Belum dikirim' : 'Sudah dikirim',
            'picket_name' => $picket->name,
            'submitted_at' => $report?->submitted_at?->toIso8601String(),
        ];
    }
}
