<?php

namespace App\Support;

use App\Enums\PaymentStatus;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Read-only aggregates behind the SmeCart seller dashboard: period KPIs with
 * deltas, Day / Week / Month revenue series and category share.
 *
 * Revenue matches the existing dashboard definition: paid online order items
 * plus the seller's share of POS consignment sales.
 */
class SellerDashboardInsights
{
    public const RANGES = [7, 30];

    private const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

    private const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    /** @var Collection<int, array{at: CarbonImmutable, amount: int, order: string, category: string}> */
    private Collection $rows;

    private CarbonImmutable $now;

    private CarbonImmutable $start;

    private CarbonImmutable $previousStart;

    public function __construct(private readonly User $seller, private readonly int $range)
    {
        $this->now = CarbonImmutable::now();
        $this->start = $this->now->subDays($range - 1)->startOfDay();
        $this->previousStart = $this->start->subDays($range);

        $from = $this->previousStart->min($this->now->subMonths(5)->startOfMonth());
        $this->rows = $this->onlineRows($from)->merge($this->offlineRows($from))->values();
    }

    public static function resolveRange(mixed $value): int
    {
        $range = (int) $value;

        return in_array($range, self::RANGES, true) ? $range : self::RANGES[0];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'range' => $this->range,
            'period' => [
                'from' => $this->start->toDateString(),
                'to' => $this->now->toDateString(),
            ],
            'kpis' => $this->kpis(),
            'series' => [
                'day' => $this->daySeries(),
                'week' => $this->weekSeries(),
                'month' => $this->monthSeries(),
            ],
            'categories' => $this->categories(),
        ];
    }

    /**
     * @return array<int, array{key: string, label: string, value: int, delta: float|null}>
     */
    private function kpis(): array
    {
        $current = $this->between($this->start, $this->now);
        $previous = $this->between($this->previousStart, $this->start->subSecond());

        $revenue = (int) $current->sum('amount');
        $previousRevenue = (int) $previous->sum('amount');
        $orders = $current->pluck('order')->unique()->count();
        $previousOrders = $previous->pluck('order')->unique()->count();
        $average = $orders > 0 ? intdiv($revenue, $orders) : 0;
        $previousAverage = $previousOrders > 0 ? intdiv($previousRevenue, $previousOrders) : 0;

        $firstPurchase = $this->firstPurchaseByBuyer();
        $newBuyers = $firstPurchase->filter(fn (CarbonImmutable $at) => $at->gte($this->start))->count();
        $previousNewBuyers = $firstPurchase
            ->filter(fn (CarbonImmutable $at) => $at->gte($this->previousStart) && $at->lt($this->start))
            ->count();

        return [
            ['key' => 'revenue', 'label' => 'Pendapatan', 'value' => $revenue, 'delta' => $this->delta($revenue, $previousRevenue)],
            ['key' => 'orders', 'label' => 'Pesanan', 'value' => $orders, 'delta' => $this->delta($orders, $previousOrders)],
            ['key' => 'average', 'label' => 'Rata-rata pesanan', 'value' => $average, 'delta' => $this->delta($average, $previousAverage)],
            ['key' => 'new_buyers', 'label' => 'Pembeli baru', 'value' => $newBuyers, 'delta' => $this->delta($newBuyers, $previousNewBuyers)],
        ];
    }

    /**
     * Today in two-hour blocks across school hours.
     *
     * @return array<int, array{label: string, value: int}>
     */
    private function daySeries(): array
    {
        $today = $this->between($this->now->startOfDay(), $this->now);

        return collect(range(6, 16, 2))
            ->map(function (int $hour) use ($today): array {
                $value = $today
                    ->filter(function (array $row) use ($hour): bool {
                        $at = max(6, min(17, $row['at']->hour));

                        return $at >= $hour && $at < $hour + 2;
                    })
                    ->sum('amount');

                return ['label' => sprintf('%02d.00', $hour), 'value' => (int) $value];
            })
            ->all();
    }

    /**
     * @return array<int, array{label: string, value: int}>
     */
    private function weekSeries(): array
    {
        return collect(range(6, 0))
            ->map(function (int $daysAgo): array {
                $day = $this->now->subDays($daysAgo);

                return [
                    'label' => self::WEEKDAYS[$day->dayOfWeek],
                    'value' => (int) $this->between($day->startOfDay(), $day->endOfDay())->sum('amount'),
                ];
            })
            ->all();
    }

    /**
     * @return array<int, array{label: string, value: int}>
     */
    private function monthSeries(): array
    {
        return collect(range(5, 0))
            ->map(function (int $monthsAgo): array {
                $month = $this->now->startOfMonth()->subMonths($monthsAgo);

                return [
                    'label' => self::MONTHS[$month->month - 1],
                    'value' => (int) $this->between($month, $month->endOfMonth())->sum('amount'),
                ];
            })
            ->all();
    }

    /**
     * Top three categories plus "Lainnya", with a one-line insight.
     *
     * @return array{items: array<int, array{name: string, share: int, value: int}>, insight: string|null}
     */
    private function categories(): array
    {
        $current = $this->between($this->start, $this->now)
            ->groupBy('category')
            ->map(fn (Collection $rows) => (int) $rows->sum('amount'))
            ->filter(fn (int $value) => $value > 0)
            ->sortDesc();
        $total = (int) $current->sum();

        if ($total === 0) {
            return ['items' => [], 'insight' => null];
        }

        $top = $current->take(3);
        $rest = $total - (int) $top->sum();
        $items = $top->map(fn (int $value, string $name) => ['name' => $name, 'value' => $value])->values();

        if ($rest > 0) {
            $items->push(['name' => 'Lainnya', 'value' => $rest]);
        }

        $items = $items->map(fn (array $item) => [
            ...$item,
            'share' => (int) round($item['value'] / $total * 100),
        ]);

        $previous = $this->between($this->previousStart, $this->start->subSecond())
            ->groupBy('category')
            ->map(fn (Collection $rows) => (int) $rows->sum('amount'));

        $growth = $top
            ->map(fn (int $value, string $name) => $this->delta($value, (int) ($previous->get($name) ?? 0)))
            ->filter(fn (?float $delta) => $delta !== null && $delta > 0)
            ->sortDesc();

        $insight = $growth->isNotEmpty()
            ? sprintf('%s naik %s%% dari periode lalu', $growth->keys()->first(), $this->formatPercent((float) $growth->first()))
            : sprintf('%s paling laris periode ini', $top->keys()->first());

        return ['items' => $items->all(), 'insight' => $insight];
    }

    /**
     * @return Collection<int, array{at: CarbonImmutable, amount: int, order: string, category: string}>
     */
    private function between(CarbonInterface $from, CarbonInterface $to): Collection
    {
        return $this->rows->filter(fn (array $row) => $row['at']->between($from, $to));
    }

    /**
     * @return Collection<int, CarbonImmutable> buyer id => first paid purchase from this seller
     */
    private function firstPurchaseByBuyer(): Collection
    {
        return DB::table('order_items')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->where('products.seller_id', $this->seller->id)
            ->where('order_items.payment_status', PaymentStatus::Paid->value)
            ->groupBy('orders.user_id')
            ->selectRaw('orders.user_id as buyer_id, MIN(order_items.created_at) as first_at')
            ->get()
            ->mapWithKeys(fn (object $row) => [(int) $row->buyer_id => CarbonImmutable::parse($row->first_at)]);
    }

    /**
     * @return Collection<int, array{at: CarbonImmutable, amount: int, order: string, category: string}>
     */
    private function onlineRows(CarbonInterface $from): Collection
    {
        return DB::table('order_items')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->leftJoin('categories', 'products.category_id', '=', 'categories.id')
            ->where('products.seller_id', $this->seller->id)
            ->where('order_items.payment_status', PaymentStatus::Paid->value)
            ->whereBetween('order_items.created_at', [$from, $this->now])
            ->get([
                'order_items.created_at',
                'order_items.subtotal',
                'order_items.order_id',
                'categories.name as category_name',
            ])
            ->map(fn (object $row) => [
                'at' => CarbonImmutable::parse($row->created_at),
                'amount' => (int) $row->subtotal,
                'order' => 'online-'.$row->order_id,
                'category' => is_string($row->category_name) ? $row->category_name : 'Lainnya',
            ]);
    }

    /**
     * @return Collection<int, array{at: CarbonImmutable, amount: int, order: string, category: string}>
     */
    private function offlineRows(CarbonInterface $from): Collection
    {
        return ReportAggregationService::sellerOfflineMovements((int) $this->seller->id, $from, $this->now)
            ->map(fn (UpJurusanStockMovement $movement) => [
                'at' => CarbonImmutable::parse($movement->created_at),
                'amount' => (int) $movement->seller_amount,
                'order' => $movement->up_jurusan_pos_sale_id
                    ? 'pos-'.$movement->up_jurusan_pos_sale_id
                    : 'pos-movement-'.$movement->id,
                'category' => $movement->consignment?->product->category->name ?? 'Lainnya',
            ]);
    }

    private function delta(int $current, int $previous): ?float
    {
        if ($previous === 0) {
            return null;
        }

        return round(($current - $previous) / $previous * 100, 1);
    }

    private function formatPercent(float $value): string
    {
        return rtrim(rtrim(number_format($value, 1, ',', '.'), '0'), ',');
    }
}
