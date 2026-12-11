<?php

namespace App\Support;

use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockMovementSource;
use App\Models\MajorGroup;
use App\Models\Position;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\User;
use Carbon\CarbonImmutable;
use Closure;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * How often each student buys and sells. A transaction is one paid order or
 * one till sale, however many items it holds; refunds do not count.
 *
 * @phpstan-type Roster array{key: string, user_id: int|null, name: string, identity_number: string|null, class_id: int|null, class: string|null, department_id: int|null, department: string|null}
 * @phpstan-type Student array{key: string, user_id: int|null, name: string, identity_number: string|null, class_id: int|null, class: string|null, department_id: int|null, department: string|null, buys: int, sells: int, total: int, spent: int, sold: int, reviews: int, last_at: string|null}
 * @phpstan-type Transaction array{id: string, kind: string, channel: string, ref: int, code: string, quantity: int, amount: int, at: string}
 * @phpstan-type Point array{label: string, buys: int, sells: int}
 */
class StudentActivity
{
    public const array PERIODS = ['month', 'semester', 'year', 'all'];

    private const string TIMEZONE = 'Asia/Jakarta';

    /** Older till sales have no receipt, so each movement stands alone. */
    private const string RECEIPT = 'COALESCE(movements.up_jurusan_pos_sale_id, -movements.id)';

    private const array MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

    private ?CarbonImmutable $from;

    /**
     * @param  MajorGroup|null  $department  null for the whole school
     */
    public function __construct(private readonly ?MajorGroup $department, private readonly string $period)
    {
        $this->from = self::start($period);
    }

    /**
     * Every current student in scope with their activity in the period.
     *
     * @return list<Student>
     */
    public function students(?int $userId = null): array
    {
        $roster = $this->roster($userId);
        $userIds = array_values(array_filter(array_column($roster, 'user_id')));
        $totals = DB::query()
            ->fromSub($this->transactionsOf($userIds), 'activity')
            ->groupBy('user_id', 'kind')
            ->selectRaw('user_id, kind, COUNT(*) as total, SUM(amount) as amount, MAX(occurred_at) as last_at')
            ->get()
            ->groupBy('user_id');
        $reviews = DB::table('reviews')
            ->whereIn('user_id', $userIds)
            ->when($this->from !== null, fn (Builder $query) => $query->where('created_at', '>=', $this->from))
            ->groupBy('user_id')
            ->selectRaw('user_id, COUNT(*) as total')
            ->pluck('total', 'user_id');

        return array_map(function (array $student) use ($totals, $reviews): array {
            $rows = $totals->get($student['user_id'] ?? 0) ?? collect();
            $buy = $rows->firstWhere('kind', 'buy');
            $sell = $rows->firstWhere('kind', 'sell');
            $lastAt = $rows->max('last_at');

            return [
                ...$student,
                'buys' => (int) ($buy->total ?? 0),
                'sells' => (int) ($sell->total ?? 0),
                'total' => (int) $rows->sum('total'),
                'spent' => (int) ($buy->amount ?? 0),
                'sold' => (int) ($sell->amount ?? 0),
                'reviews' => (int) ($reviews[$student['user_id'] ?? 0] ?? 0),
                'last_at' => $lastAt === null ? null : CarbonImmutable::parse($lastAt)->toIso8601String(),
            ];
        }, $roster);
    }

    /**
     * One student in scope, or null when they are outside it.
     *
     * @return Student|null
     */
    public function student(int $userId): ?array
    {
        return $this->students($userId)[0] ?? null;
    }

    /**
     * @return list<Transaction>
     */
    public function transactions(int $userId): array
    {
        return array_values(DB::query()
            ->fromSub($this->transactionsOf([$userId]), 'activity')
            ->orderByDesc('occurred_at')
            ->get()
            ->map(fn (object $row): array => [
                'id' => "{$row->kind}-{$row->channel}-{$row->ref}",
                'kind' => (string) $row->kind,
                'channel' => (string) $row->channel,
                'ref' => (int) $row->ref,
                'code' => (string) ($row->code ?? "TRX-{$row->ref}"),
                'quantity' => (int) $row->quantity,
                'amount' => (int) $row->amount,
                'at' => CarbonImmutable::parse($row->occurred_at)->toIso8601String(),
            ])->all());
    }

    /**
     * How busy each month was, or each week when the period is one month.
     *
     * @param  list<Transaction>  $transactions
     * @return list<Point>
     */
    public function timeline(array $transactions): array
    {
        $dated = collect($transactions)->map(fn (array $row): array => [
            'kind' => $row['kind'],
            'at' => CarbonImmutable::parse($row['at'])->setTimezone(self::TIMEZONE),
        ]);
        $point = function (string $label, Closure $inside) use ($dated): array {
            $kinds = $dated->filter($inside)->countBy('kind');

            return ['label' => $label, 'buys' => $kinds['buy'] ?? 0, 'sells' => $kinds['sell'] ?? 0];
        };
        $today = CarbonImmutable::now(self::TIMEZONE);

        if ($this->period === 'month') {
            return array_map(function (int $week) use ($point, $today): array {
                $first = $week * 7 - 6;

                return $point(
                    $first.'–'.min($week * 7, $today->daysInMonth),
                    fn (array $row): bool => intdiv($row['at']->day - 1, 7) + 1 === $week,
                );
            }, range(1, (int) ceil($today->daysInMonth / 7)));
        }

        $first = $this->from?->setTimezone(self::TIMEZONE) ?? $today->startOfMonth()->subMonths(11);

        return array_map(function (int $offset) use ($point, $first): array {
            $month = $first->addMonths($offset);

            return $point(
                self::MONTHS[$month->month - 1],
                fn (array $row): bool => $row['at']->isSameMonth($month),
            );
        }, range(0, $this->period === 'semester' ? 5 : 11));
    }

    /**
     * Adds what was in each transaction: only this student's own goods.
     *
     * @param  list<Transaction>  $transactions
     * @return list<array<string, mixed>>
     */
    public function withItems(array $transactions, int $userId): array
    {
        $items = collect($transactions)
            ->groupBy(fn (array $row): string => "{$row['kind']}-{$row['channel']}")
            ->flatMap(fn (Collection $rows, string $source): Collection => $this->itemsOf($source, $userId, array_values($rows->pluck('ref')->all()))
                ->get()
                ->map(fn (object $item): array => [
                    'transaction' => "{$source}-{$item->ref}",
                    'name' => $item->name ?? 'Barang dihapus',
                    'quantity' => (int) $item->quantity,
                    'amount' => (int) $item->amount,
                ]))
            ->groupBy('transaction');

        return array_map(fn (array $row): array => [
            ...$row,
            'items' => array_values($items->get($row['id'])?->all() ?? []),
        ], $transactions);
    }

    /**
     * @return Collection<int, SchoolClass>
     */
    public function classes(): Collection
    {
        return SchoolClass::query()
            ->when($this->department !== null, fn ($query) => $query
                ->whereRelation('major', 'major_group_id', $this->department?->id))
            ->orderBy('grade_level')->orderBy('name')
            ->get(['id', 'name', 'grade_level'])
            ->toBase();
    }

    /**
     * Students on the school's roster, plus accounts made before the roster
     * existed. Graduates are left out.
     *
     * @return list<Roster>
     */
    private function roster(?int $userId): array
    {
        $positionId = Position::query()->where('code', Position::STUDENT)->value('id');
        $class = ['schoolClass:id,name,major_id', 'schoolClass.major:id,major_group_id', 'schoolClass.major.majorGroup:id,code,name'];
        $inScope = fn ($query) => $query
            ->where('position_id', $positionId)
            ->where(fn ($active) => $active->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->when($this->department !== null, fn ($scoped) => $scoped
                ->whereRelation('schoolClass.major', 'major_group_id', $this->department?->id));

        $members = SchoolMember::query()->with($class)->whereNull('graduated_at')->tap($inScope)
            ->when($userId !== null, fn ($query) => $query->where('user_id', $userId))
            ->get();
        $accounts = User::query()->with($class)->tap($inScope)
            ->whereNotIn('id', SchoolMember::query()->whereNotNull('user_id')->select('user_id'))
            ->when($userId !== null, fn ($query) => $query->whereKey($userId))
            ->get();

        return array_map(fn (SchoolMember|User $student): array => [
            'key' => $student instanceof User ? "user-{$student->id}" : "member-{$student->id}",
            'user_id' => $student instanceof User ? $student->id : $student->user_id,
            'name' => $student->name,
            'identity_number' => $student instanceof User ? null : $student->identity_number,
            'class_id' => $student->class_id,
            'class' => $student->schoolClass?->name,
            'department_id' => $student->schoolClass?->major->major_group_id,
            'department' => $student->schoolClass?->major->majorGroup->shortName(),
        ], [...$members->all(), ...$accounts->all()]);
    }

    /**
     * @param  list<int>  $userIds
     */
    private function transactionsOf(array $userIds): Builder
    {
        return $this->onlineBuys($userIds)
            ->unionAll($this->tillBuys($userIds))
            ->unionAll($this->onlineSales($userIds))
            ->unionAll($this->consignedSales($userIds))
            ->unionAll($this->tillSales($userIds));
    }

    /**
     * @param  list<int>  $userIds
     */
    private function onlineBuys(array $userIds): Builder
    {
        return $this->boughtItems($userIds)
            ->groupBy('orders.user_id', 'orders.id')
            ->selectRaw("orders.user_id as user_id, 'buy' as kind, 'online' as channel, orders.id as ref, MAX(orders.code) as code, MAX(orders.created_at) as occurred_at, SUM(order_items.quantity) as quantity, SUM(order_items.subtotal) as amount");
    }

    /**
     * @param  list<int>  $userIds
     */
    private function tillBuys(array $userIds): Builder
    {
        return DB::table('up_jurusan_pos_sales')
            ->whereIn('buyer_id', $userIds)
            ->when($this->from !== null, fn (Builder $query) => $query->where('created_at', '>=', $this->from))
            ->selectRaw("buyer_id as user_id, 'buy' as kind, 'pos' as channel, id as ref, code, created_at as occurred_at, total_quantity as quantity, total_amount as amount");
    }

    /**
     * @param  list<int>  $userIds
     */
    private function onlineSales(array $userIds): Builder
    {
        return $this->soldItems($userIds)
            ->groupBy('products.seller_id', 'orders.id')
            ->selectRaw("products.seller_id as user_id, 'sell' as kind, 'online' as channel, orders.id as ref, MAX(orders.code) as code, MAX(orders.created_at) as occurred_at, SUM(order_items.quantity) as quantity, SUM(order_items.subtotal) as amount");
    }

    /**
     * Goods the student left with another seller's store.
     *
     * @param  list<int>  $userIds
     */
    private function consignedSales(array $userIds): Builder
    {
        return $this->consignedItems($userIds)
            ->groupBy('store_consignments.consignor_id', 'orders.id')
            ->selectRaw("store_consignments.consignor_id as user_id, 'sell' as kind, 'consigned' as channel, orders.id as ref, MAX(orders.code) as code, MAX(orders.created_at) as occurred_at, SUM(order_items.quantity) as quantity, SUM(order_items.subtotal) as amount");
    }

    /**
     * Goods the student left with a department's unit, sold at its till.
     *
     * @param  list<int>  $userIds
     */
    private function tillSales(array $userIds): Builder
    {
        $receipt = self::RECEIPT;

        return $this->tillMovements($userIds)
            ->groupBy('consignments.seller_id')
            ->groupByRaw($receipt)
            ->selectRaw("consignments.seller_id as user_id, 'sell' as kind, 'pos' as channel, {$receipt} as ref, MAX(receipts.code) as code, MAX(movements.created_at) as occurred_at, SUM(movements.quantity) as quantity, SUM(movements.gross_amount) as amount");
    }

    /**
     * @param  list<int>  $refs
     */
    private function itemsOf(string $source, int $userId, array $refs): Builder
    {
        $orderItem = 'order_items.order_id as ref, order_items.product_name as name, order_items.quantity as quantity, order_items.subtotal as amount';
        $movement = 'COALESCE(products.name, consigned.name) as name, movements.quantity as quantity, movements.gross_amount as amount';

        return match ($source) {
            'buy-online' => $this->boughtItems([$userId])->whereIn('orders.id', $refs)->selectRaw($orderItem),
            'sell-online' => $this->soldItems([$userId])->whereIn('orders.id', $refs)->selectRaw($orderItem),
            'sell-consigned' => $this->consignedItems([$userId])->whereIn('orders.id', $refs)->selectRaw($orderItem),
            'sell-pos' => self::named($this->tillMovements([$userId]))
                ->whereIn(DB::raw(self::RECEIPT), $refs)
                ->selectRaw(self::RECEIPT.' as ref, '.$movement),
            default => self::named(DB::table('up_jurusan_stock_movements as movements')
                ->leftJoin('up_jurusan_consignments as consignments', 'consignments.id', '=', 'movements.up_jurusan_consignment_id'))
                ->whereIn('movements.up_jurusan_pos_sale_id', $refs)
                ->where('movements.type', 'out')
                ->where('movements.source', StockMovementSource::PosSale->value)
                ->selectRaw('movements.up_jurusan_pos_sale_id as ref, '.$movement),
        };
    }

    private static function named(Builder $movements): Builder
    {
        return $movements
            ->leftJoin('products', 'products.id', '=', 'movements.product_id')
            ->leftJoin('products as consigned', 'consigned.id', '=', 'consignments.product_id');
    }

    /**
     * @param  list<int>  $userIds
     */
    private function boughtItems(array $userIds): Builder
    {
        return $this->paidItems()->whereIn('orders.user_id', $userIds);
    }

    /**
     * @param  list<int>  $userIds
     */
    private function soldItems(array $userIds): Builder
    {
        return $this->paidItems()
            ->join('products', 'products.id', '=', 'order_items.product_id')
            ->whereIn('products.seller_id', $userIds);
    }

    /**
     * @param  list<int>  $userIds
     */
    private function consignedItems(array $userIds): Builder
    {
        return $this->paidItems()
            ->join('store_consignments', 'store_consignments.product_id', '=', 'order_items.product_id')
            ->whereIn('store_consignments.consignor_id', $userIds)
            ->whereColumn('store_consignments.consignor_id', '!=', 'store_consignments.seller_id')
            ->whereColumn('orders.created_at', '>=', 'store_consignments.created_at')
            ->where(fn (Builder $query) => $query
                ->whereNull('store_consignments.ended_at')
                ->orWhereColumn('orders.created_at', '<=', 'store_consignments.ended_at'));
    }

    /**
     * @param  list<int>  $userIds
     */
    private function tillMovements(array $userIds): Builder
    {
        return DB::table('up_jurusan_stock_movements as movements')
            ->join('up_jurusan_consignments as consignments', 'consignments.id', '=', 'movements.up_jurusan_consignment_id')
            ->leftJoin('up_jurusan_pos_sales as receipts', 'receipts.id', '=', 'movements.up_jurusan_pos_sale_id')
            ->whereIn('consignments.seller_id', $userIds)
            ->where('movements.type', 'out')
            ->where('movements.source', StockMovementSource::PosSale->value)
            ->whereNotExists(fn (Builder $query) => $query->selectRaw('1')
                ->from('up_jurusan_stock_movements as reversals')
                ->whereColumn('reversals.reverses_movement_id', 'movements.id'))
            ->when($this->from !== null, fn (Builder $query) => $query->where('movements.created_at', '>=', $this->from));
    }

    private function paidItems(): Builder
    {
        return DB::table('order_items')
            ->join('orders', 'orders.id', '=', 'order_items.order_id')
            ->where('order_items.payment_status', PaymentStatus::Paid->value)
            ->where('order_items.status', '!=', OrderItemStatus::Cancelled->value)
            ->when($this->from !== null, fn (Builder $query) => $query->where('orders.created_at', '>=', $this->from));
    }

    /** School semesters start in January and July, school years in July. */
    private static function start(string $period): ?CarbonImmutable
    {
        $now = CarbonImmutable::now(self::TIMEZONE);
        $july = $now->startOfYear()->addMonths(6);

        $start = match ($period) {
            'month' => $now->startOfMonth(),
            'semester' => $now->month >= 7 ? $july : $now->startOfYear(),
            'year' => $now->month >= 7 ? $july : $july->subYear(),
            default => null,
        };

        return $start?->utc();
    }
}
