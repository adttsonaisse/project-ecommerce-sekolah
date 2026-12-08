<?php

namespace App\Support;

use App\Enums\OrderItemStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\ProductSalesMethod;
use App\Enums\StockMovementSource;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Read-only aggregates behind the SmeCart seller Reports page. Revenue
 * follows the dashboard definition: paid online order items plus the
 * seller's share of POS consignment sales.
 *
 * @phpstan-type ReportRow array{at: CarbonImmutable, amount: int, quantity: int, order: string, channel: string, method: string, class: string|null}
 */
class SellerReportInsights
{
    public const PERIODS = ['week', 'month', 'semester', 'year'];

    private const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    private const WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

    private const SLOTS = [
        ['key' => 'morning', 'label' => 'Pagi · sebelum 09.00', 'from' => 0, 'to' => 9, 'break' => false],
        ['key' => 'break_1', 'label' => 'Istirahat 1 · 09.00–10.00', 'from' => 9, 'to' => 10, 'break' => true],
        ['key' => 'lessons', 'label' => 'Jam pelajaran · 10.00–12.00', 'from' => 10, 'to' => 12, 'break' => false],
        ['key' => 'break_2', 'label' => 'Istirahat 2 · 12.00–13.00', 'from' => 12, 'to' => 13, 'break' => true],
        ['key' => 'after', 'label' => 'Pulang · setelah 13.00', 'from' => 13, 'to' => 24, 'break' => false],
    ];

    private CarbonImmutable $now;

    private CarbonImmutable $start;

    private CarbonImmutable $end;

    private CarbonImmutable $previousStart;

    private CarbonImmutable $previousEnd;

    /** @var list<ReportRow> */
    private array $rows;

    /** @var list<ReportRow> */
    private array $previousRows;

    public function __construct(private readonly User $seller, private readonly string $period)
    {
        $this->now = CarbonImmutable::now();
        [$this->start, $this->end, $this->previousStart, $this->previousEnd] = $this->bounds();

        $this->rows = $this->collectRows($this->start, $this->end);
        $this->previousRows = $this->collectRows($this->previousStart, $this->previousEnd);
    }

    public static function resolvePeriod(mixed $value): string
    {
        return is_string($value) && in_array($value, self::PERIODS, true) ? $value : 'month';
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'period' => $this->period,
            'label' => $this->label($this->start, $this->end),
            'compare_label' => $this->label($this->previousStart, $this->previousEnd),
            'range' => [
                'from' => $this->start->toDateString(),
                'to' => $this->end->toDateString(),
            ],
            'kpis' => $this->kpis(),
            'buckets' => $this->buckets(),
            'slots' => $this->slots(),
            'classes' => $this->classes(),
            'payments' => $this->payments(),
        ];
    }

    /**
     * @return array{0: CarbonImmutable, 1: CarbonImmutable, 2: CarbonImmutable, 3: CarbonImmutable}
     */
    private function bounds(): array
    {
        return match ($this->period) {
            'week' => [
                $start = $this->now->subDays(6)->startOfDay(),
                $this->now->endOfDay(),
                $start->subDays(7),
                $start->subSecond(),
            ],
            'semester' => (function (): array {
                $start = $this->now->month >= 7
                    ? $this->now->setDate($this->now->year, 7, 1)->startOfDay()
                    : $this->now->startOfYear();
                $previousStart = $start->subMonths(6);

                return [$start, $start->addMonths(6)->subSecond(), $previousStart, $start->subSecond()];
            })(),
            'year' => [
                $start = $this->now->startOfYear(),
                $this->now->endOfYear(),
                $start->subYear(),
                $start->subSecond(),
            ],
            default => [
                $start = $this->now->startOfMonth(),
                $this->now->endOfMonth(),
                $start->subMonth(),
                $start->subSecond(),
            ],
        };
    }

    private function label(CarbonImmutable $from, CarbonImmutable $to): string
    {
        return match ($this->period) {
            'week' => sprintf('%d %s – %d %s %d', $from->day, self::MONTHS[$from->month - 1], $to->day, self::MONTHS[$to->month - 1], $to->year),
            'semester' => sprintf('Semester %d · %s – %s %d', $from->month >= 7 ? 1 : 2, self::MONTHS[$from->month - 1], self::MONTHS[$to->month - 1], $to->year),
            'year' => (string) $from->year,
            default => self::MONTHS[$from->month - 1].' '.$from->year,
        };
    }

    /**
     * @return array<int, array{key: string, label: string, value: int, delta: float|null}>
     */
    private function kpis(): array
    {
        $revenue = (int) collect($this->rows)->sum('amount');
        $orders = collect($this->rows)->pluck('order')->unique()->count();
        $items = (int) collect($this->rows)->sum('quantity');
        $cancelled = $this->cancelledValue($this->start, $this->end);

        return [
            ['key' => 'revenue', 'label' => 'Pendapatan', 'value' => $revenue, 'delta' => $this->delta($revenue, (int) collect($this->previousRows)->sum('amount'))],
            ['key' => 'items', 'label' => 'Item terjual', 'value' => $items, 'delta' => $this->delta($items, (int) collect($this->previousRows)->sum('quantity'))],
            ['key' => 'orders', 'label' => 'Pesanan', 'value' => $orders, 'delta' => $this->delta($orders, collect($this->previousRows)->pluck('order')->unique()->count())],
            ['key' => 'cancelled', 'label' => 'Pembatalan', 'value' => $cancelled, 'delta' => $this->delta($cancelled, $this->cancelledValue($this->previousStart, $this->previousEnd))],
        ];
    }

    /**
     * Revenue buckets split by channel: direct online, consigned online, POS.
     *
     * @return array<int, array{label: string, online: int, consigned: int, pos: int, total: int}>
     */
    private function buckets(): array
    {
        $ranges = match ($this->period) {
            'week' => collect(range(0, 6))->map(fn (int $i) => [
                $day = $this->start->addDays($i),
                $day->endOfDay(),
                self::WEEKDAYS[$day->dayOfWeek],
            ]),
            'month' => collect(range(0, 4))
                ->map(fn (int $i) => [
                    $this->start->addDays($i * 7),
                    min($this->start->addDays($i * 7 + 6)->endOfDay(), $this->end),
                    'Mg '.($i + 1),
                ])
                ->filter(fn (array $range) => $range[0]->lte($this->end)),
            default => collect(range(0, $this->period === 'year' ? 11 : 5))->map(fn (int $i) => [
                $month = $this->start->addMonths($i),
                $month->endOfMonth(),
                self::MONTHS[$month->month - 1],
            ]),
        };

        return $ranges
            ->map(function (array $range): array {
                [$from, $to, $label] = $range;
                $rows = collect($this->rows)->filter(fn (array $row) => $row['at']->between($from, $to));
                $byChannel = fn (string $channel) => (int) $rows->where('channel', $channel)->sum('amount');

                return [
                    'label' => $label,
                    'online' => $byChannel('online'),
                    'consigned' => $byChannel('consigned'),
                    'pos' => $byChannel('pos'),
                    'total' => (int) $rows->sum('amount'),
                ];
            })
            ->values()
            ->all();
    }

    /**
     * @return array{items: array<int, array{key: string, label: string, share: int}>, break_share: int}
     */
    private function slots(): array
    {
        $total = count($this->rows);
        $items = [];
        $breakShare = 0;

        foreach (self::SLOTS as $slot) {
            $count = collect($this->rows)
                ->filter(fn (array $row) => $row['at']->hour >= $slot['from'] && $row['at']->hour < $slot['to'])
                ->count();
            $share = $total > 0 ? (int) round($count / $total * 100) : 0;
            $items[] = ['key' => $slot['key'], 'label' => $slot['label'], 'share' => $share];

            if ($slot['break']) {
                $breakShare += $share;
            }
        }

        return ['items' => $items, 'break_share' => $breakShare];
    }

    /**
     * @return array<int, array{name: string, orders: int, revenue: int}>
     */
    private function classes(): array
    {
        return collect($this->rows)
            ->where('channel', '!=', 'pos')
            ->groupBy(fn (array $row) => $row['class'] ?? 'Tanpa kelas')
            ->map(fn (Collection $rows, string $name) => [
                'name' => $name,
                'orders' => $rows->pluck('order')->unique()->count(),
                'revenue' => (int) $rows->sum('amount'),
            ])
            ->sortByDesc('revenue')
            ->take(4)
            ->values()
            ->all();
    }

    /**
     * @return array{items: array<int, array{key: string, label: string, value: int, share: int}>, cash_share: int, previous_cash_share: int|null}
     */
    private function payments(): array
    {
        $total = (int) collect($this->rows)->sum('amount');
        $items = collect($this->rows)
            ->groupBy('method')
            ->map(fn (Collection $rows, string $method) => [
                'key' => $method,
                'label' => $method === 'pos' ? 'Kasir UP Jurusan' : (PaymentMethod::tryFrom($method)?->label() ?? $method),
                'value' => (int) $rows->sum('amount'),
            ])
            ->sortByDesc('value')
            ->values()
            ->map(fn (array $item) => [...$item, 'share' => $total > 0 ? (int) round($item['value'] / $total * 100) : 0]);

        $previousTotal = (int) collect($this->previousRows)->sum('amount');

        return [
            'items' => $items->all(),
            'cash_share' => $this->cashShare($this->rows, $total),
            'previous_cash_share' => $previousTotal > 0 ? $this->cashShare($this->previousRows, $previousTotal) : null,
        ];
    }

    /**
     * @param  list<ReportRow>  $rows
     */
    private function cashShare(array $rows, int $total): int
    {
        if ($total === 0) {
            return 0;
        }

        $cash = (int) collect($rows)->where('method', PaymentMethod::Cash->value)->sum('amount');

        return (int) round($cash / $total * 100);
    }

    private function cancelledValue(CarbonImmutable $from, CarbonImmutable $to): int
    {
        return (int) DB::table('order_items')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->where('products.seller_id', $this->seller->id)
            ->where('order_items.status', OrderItemStatus::Cancelled->value)
            ->whereBetween('order_items.created_at', [$from, $to])
            ->sum('order_items.subtotal');
    }

    /**
     * @return list<ReportRow>
     */
    private function collectRows(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $online = DB::table('order_items')
            ->join('products', 'order_items.product_id', '=', 'products.id')
            ->join('orders', 'order_items.order_id', '=', 'orders.id')
            ->join('users', 'orders.user_id', '=', 'users.id')
            ->leftJoin('classes', 'users.class_id', '=', 'classes.id')
            ->where('products.seller_id', $this->seller->id)
            ->where('order_items.payment_status', PaymentStatus::Paid->value)
            ->whereBetween('order_items.created_at', [$from, $to])
            ->get([
                'order_items.created_at',
                'order_items.subtotal',
                'order_items.quantity',
                'order_items.order_id',
                'orders.payment_method',
                'products.sales_method',
                'classes.name as class_name',
            ])
            ->map(fn (object $row) => [
                'at' => CarbonImmutable::parse($row->created_at),
                'amount' => (int) $row->subtotal,
                'quantity' => (int) $row->quantity,
                'order' => 'online-'.$row->order_id,
                'channel' => $row->sales_method === ProductSalesMethod::UpJurusan->value ? 'consigned' : 'online',
                'method' => is_string($row->payment_method) ? $row->payment_method : PaymentMethod::Cash->value,
                'class' => is_string($row->class_name) ? $row->class_name : null,
            ]);

        $pos = DB::table('up_jurusan_stock_movements')
            ->join('up_jurusan_consignments', 'up_jurusan_stock_movements.up_jurusan_consignment_id', '=', 'up_jurusan_consignments.id')
            ->where('up_jurusan_consignments.seller_id', $this->seller->id)
            ->where('up_jurusan_stock_movements.type', 'out')
            ->where('up_jurusan_stock_movements.source', StockMovementSource::PosSale->value)
            ->whereBetween('up_jurusan_stock_movements.created_at', [$from, $to])
            ->get([
                'up_jurusan_stock_movements.id',
                'up_jurusan_stock_movements.created_at',
                'up_jurusan_stock_movements.seller_amount',
                'up_jurusan_stock_movements.quantity',
                'up_jurusan_stock_movements.up_jurusan_pos_sale_id',
            ])
            ->map(fn (object $row) => [
                'at' => CarbonImmutable::parse($row->created_at),
                'amount' => (int) $row->seller_amount,
                'quantity' => (int) $row->quantity,
                'order' => $row->up_jurusan_pos_sale_id ? 'pos-'.$row->up_jurusan_pos_sale_id : 'pos-movement-'.$row->id,
                'channel' => 'pos',
                'method' => 'pos',
                'class' => null,
            ]);

        return [...$online->values()->all(), ...$pos->values()->all()];
    }

    private function delta(int $current, int $previous): ?float
    {
        if ($previous === 0) {
            return null;
        }

        return round(($current - $previous) / $previous * 100, 1);
    }
}
