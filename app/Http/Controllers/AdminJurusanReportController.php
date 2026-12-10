<?php

namespace App\Http\Controllers;

use App\Enums\StockMovementSource;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Http\Middleware\HandleInertiaRequests;
use App\Models\UpJurusan;
use App\Models\UpJurusanDailyReport;
use App\Models\UpJurusanDailyReportTransaction;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Support\NotificationDispatch;
use App\Support\ReportAggregationService;
use Carbon\CarbonInterface;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;
use Inertia\Response;

/**
 * @phpstan-type ReportItem array{id: int, product_name: string, quantity: int, unit_price: int, subtotal: int}
 * @phpstan-type ReportTransaction array{id: string, code: string, total_quantity: int, total_amount: int, commission_amount: int, seller_amount: int, created_at: string|null, items: array<int, ReportItem>}
 */
class AdminJurusanReportController extends Controller
{
    public function index(Request $request): Response
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();
        $validated = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
            'period' => ['nullable', 'in:today,week,month,semester'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);
        $date = $validated['date'] ?? now()->toDateString();
        $period = $validated['period'] ?? 'month';

        $hasDateFilter = $request->filled('date');

        $upJurusans = UpJurusan::query()
            ->where('admin_jurusan_id', $adminJurusan->id)
            ->select(['id', 'name'])
            ->withCount(['consignments as pending_consignments_count' => fn ($query) => $query
                ->where('status', UpJurusanConsignmentStatus::PendingApproval),
            ])
            ->withMax('semesters as semester_closed_at', 'closed_at')
            ->get();
        $upJurusanIds = $upJurusans->modelKeys();
        $upJurusanNames = $upJurusans->pluck('name', 'id');
        $primaryUp = $upJurusans->first();
        [$from, $to] = $this->periodRange($period, $hasDateFilter ? $date : null);
        // A closed semester is archived: only its exact dates show it again.
        $closedAt = $primaryUp?->getAttribute('semester_closed_at');

        if (! $hasDateFilter && $closedAt !== null && $from->lessThan($closedAt)) {
            $from = Carbon::parse($closedAt);
        }

        HandleInertiaRequests::rememberAdminJurusanHeader(
            $request,
            $primaryUp?->name,
            (int) $primaryUp?->getAttribute('pending_consignments_count'),
        );

        $stats = ReportAggregationService::adminDailyReportStats(
            $upJurusanIds,
            $primaryUp?->id,
            $date,
            $from,
            $to,
        );

        $dailyReports = UpJurusanDailyReport::query()
            ->with('user:id,name')
            ->withCount('transactions')
            ->whereIn('up_jurusan_id', $upJurusanIds)
            ->when($hasDateFilter, fn ($q) => $q->whereDate('report_date', $date))
            ->when(! $hasDateFilter, fn ($q) => $q->whereDate('report_date', '>=', $from->toDateString()))
            ->latest('submitted_at')
            ->paginate(10, ['*'], 'page', null, $hasDateFilter ? $stats['summary']['reports'] : $stats['since_start'])
            ->withQueryString();

        $analytics = $this->periodAnalytics($primaryUp, $from, $to, $stats['primary_in_range']);

        return Inertia::render('admin-jurusan/reports/index', [
            'upJurusanName' => $primaryUp?->name,
            'filters' => [
                'date' => $date,
                'period' => $period,
                'has_date_filter' => $hasDateFilter,
            ],
            'summary' => $stats['summary'],
            'analytics' => $analytics,
            'reports' => $dailyReports
                ->through(fn (UpJurusanDailyReport $report) => [
                    'id' => $report->id,
                    'report_date' => $report->report_date->toDateString(),
                    'picket_name' => $report->user->name,
                    'up_jurusan_name' => (string) $upJurusanNames->get($report->up_jurusan_id),
                    'transactions_count' => (int) $report->transactions_count,
                    'total_sold' => $report->total_sold,
                    'total_revenue' => $report->total_revenue,
                    'submitted_at' => $report->submitted_at->toIso8601String(),
                ]),
        ]);
    }

    /**
     * Asks the unit's officer for today's report.
     */
    public function remind(Request $request): RedirectResponse
    {
        $validated = $request->validate(['message' => ['required', 'string', 'max:300']]);
        $officer = $this->officer($request);

        if ($officer === null) {
            return back()->with('error', 'Unit ini belum punya petugas piket.');
        }

        NotificationDispatch::toUser($officer->id, 'system', "report-reminder:{$officer->id}:".now()->timestamp, [
            'title' => 'Laporan harian ditunggu',
            'description' => $validated['message'],
            'href' => route('picket.reports', [], false),
        ]);

        return back()->with('success', "Pengingat dikirim ke {$officer->name}.");
    }

    private function officer(Request $request): ?User
    {
        return User::query()
            ->where('role', UserRole::PicketOfficer)
            ->whereHas('upJurusan', fn ($query) => $query->where('admin_jurusan_id', $request->user()?->id))
            ->first();
    }

    public function show(Request $request, UpJurusanDailyReport $report): Response
    {
        /** @var User $adminJurusan */
        $adminJurusan = $request->user();
        $report->load([
            'user:id,name',
            'upJurusan:id,name,admin_jurusan_id',
            'transactions' => fn ($query) => $query->latest('sold_at'),
            'transactions.items',
        ]);

        abort_unless($report->upJurusan->admin_jurusan_id === $adminJurusan->id, 403);

        return Inertia::render('admin-jurusan/reports/show', [
            'report' => [
                'id' => $report->id,
                'date' => $report->report_date->toDateString(),
                'picket_name' => $report->user->name,
                'up_jurusan_name' => $report->upJurusan->name,
                'total_sold' => $report->total_sold,
                'total_revenue' => $report->total_revenue,
                'submitted_at' => $report->submitted_at->toIso8601String(),
            ],
            'transactions' => $this->reportTransactions($report),
        ]);
    }

    /**
     * @return array{CarbonInterface, CarbonInterface}
     */
    private function periodRange(string $period, ?string $specificDate): array
    {
        if ($specificDate !== null) {
            return [Carbon::parse($specificDate)->startOfDay(), Carbon::parse($specificDate)->endOfDay()];
        }

        $from = match ($period) {
            'today' => now()->startOfDay(),
            'week' => now()->startOfWeek(Carbon::MONDAY),
            'semester' => now()->subMonths(6)->startOfDay(),
            default => now()->startOfMonth(),
        };

        return [$from, now()->endOfDay()];
    }

    /**
     * @return array{
     *     revenue: int,
     *     transactions: int,
     *     avg_basket: int,
     *     reports_submitted: int,
     *     items_sold: int,
     *     daily_chart: list<array{label: string, date: string, revenue: int, is_today: bool}>,
     *     channel_split: array{total: int, pos_amount: int, pos_pct: int, online_amount: int, online_pct: int, top_product: array{name: string, sold: int}|null},
     * }
     */
    private function periodAnalytics(?UpJurusan $upJurusan, CarbonInterface $from, CarbonInterface $to, int $reportsSubmitted): array
    {
        if ($upJurusan === null) {
            return [
                'revenue' => 0,
                'transactions' => 0,
                'avg_basket' => 0,
                'reports_submitted' => 0,
                'items_sold' => 0,
                'daily_chart' => [],
                'channel_split' => [
                    'total' => 0,
                    'pos_amount' => 0,
                    'pos_pct' => 0,
                    'online_amount' => 0,
                    'online_pct' => 0,
                    'top_product' => null,
                ],
            ];
        }

        $movements = ReportAggregationService::upSalesMovementsQuery(
            (int) $upJurusan->id,
            from: $from,
            to: $to,
        )
            ->with(['product:id,name', 'consignment.product:id,name', 'consignment.variant:id,name', 'variant:id,name'])
            ->get([
                'id',
                'product_id',
                'product_variant_id',
                'up_jurusan_consignment_id',
                'up_jurusan_pos_sale_id',
                'order_id',
                'source',
                'quantity',
                'gross_amount',
                'commission_amount',
                'created_at',
            ]);

        $revenue = ReportAggregationService::upRevenueFromMovements($movements);
        $posTx = $movements->pluck('up_jurusan_pos_sale_id')->filter()->unique()->count();
        $onlineTx = $movements->pluck('order_id')->filter()->unique()->count();
        $transactions = $posTx + $onlineTx;
        $avgBasket = $transactions > 0 ? (int) round($revenue / $transactions) : 0;
        $itemsSold = (int) $movements->sum('quantity');

        $posMovements = $movements->filter(fn (UpJurusanStockMovement $m) => $m->source === StockMovementSource::PosSale);
        $onlineMovements = $movements->filter(fn (UpJurusanStockMovement $m) => $m->source === StockMovementSource::OnlineOrder);

        $posAmount = ReportAggregationService::upRevenueFromMovements($posMovements);
        $onlineAmount = ReportAggregationService::upRevenueFromMovements($onlineMovements);
        $splitTotal = $posAmount + $onlineAmount;
        $posPct = $splitTotal > 0 ? (int) round(($posAmount / $splitTotal) * 100) : 0;
        $onlinePct = $splitTotal > 0 ? max(0, 100 - $posPct) : 0;

        $productSold = [];
        foreach ($movements as $m) {
            $name = $m->displayName();
            if ($name === '-') {
                continue;
            }
            $productSold[$name] = ($productSold[$name] ?? 0) + (int) $m->quantity;
        }
        arsort($productSold);
        $topName = array_key_first($productSold);
        $topProduct = $topName !== null ? ['name' => (string) $topName, 'sold' => (int) $productSold[$topName]] : null;

        $chartRaw = ReportAggregationService::upRevenueChart((int) $upJurusan->id, 7);
        $todayStr = now()->toDateString();
        $dailyChart = array_map(fn (array $row): array => [
            'label' => Carbon::parse($row['day'])->translatedFormat('d M'),
            'date' => $row['day'],
            'revenue' => (int) $row['revenue'],
            'is_today' => $row['day'] === $todayStr,
        ], $chartRaw);

        return [
            'revenue' => $revenue,
            'transactions' => $transactions,
            'avg_basket' => $avgBasket,
            'reports_submitted' => $reportsSubmitted,
            'items_sold' => $itemsSold,
            'daily_chart' => $dailyChart,
            'channel_split' => [
                'total' => $splitTotal,
                'pos_amount' => $posAmount,
                'pos_pct' => $posPct,
                'online_amount' => $onlineAmount,
                'online_pct' => $onlinePct,
                'top_product' => $topProduct,
            ],
        ];
    }

    /**
     * @return array<int, ReportTransaction>
     */
    private function reportTransactions(UpJurusanDailyReport $report): array
    {
        return $report->transactions
            ->map(fn (UpJurusanDailyReportTransaction $transaction) => [
                'id' => "report-transaction-{$transaction->id}",
                'code' => $transaction->code,
                'total_quantity' => $transaction->total_quantity,
                'total_amount' => $transaction->total_amount,
                'commission_amount' => $transaction->commission_amount,
                'seller_amount' => $transaction->seller_amount,
                'created_at' => $transaction->sold_at?->toIso8601String(),
                'items' => $transaction->items
                    ->map(fn ($item) => [
                        'id' => $item->id,
                        'product_name' => $item->product_name,
                        'quantity' => $item->quantity,
                        'unit_price' => $item->unit_price,
                        'subtotal' => $item->subtotal,
                    ])
                    ->values()
                    ->all(),
            ])
            ->values()
            ->all();
    }
}
