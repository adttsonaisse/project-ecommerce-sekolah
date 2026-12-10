<?php

namespace App\Support;

use App\Enums\OrderItemStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\StoreConsignmentStatus;
use App\Models\Category;
use App\Models\Product;
use App\Models\StoreConsignment;
use Closure;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Goods other people sell through a seller's store: what was sold, what the
 * store keeps, and what it still owes.
 */
class StoreConsignments
{
    /** What happens to goods that did not sell. */
    public const string RETURN = 'return';

    public const string DISCOUNT = 'discount';

    /** Hour the agreed discount may start, in the school's time. */
    private const int DISCOUNT_HOUR = 13;

    private const array REMINDERS = [
        self::DISCOUNT => 'Jam 13.00, waktunya diskon titipan',
        self::RETURN => 'Jam 14.00, kembalikan sisa titipan',
    ];

    /**
     * @param  EloquentCollection<int, StoreConsignment>  $consignments
     * @return list<array<string, mixed>>
     */
    public static function payload(EloquentCollection $consignments): array
    {
        $consignments->loadMissing(['seller:id,name', 'consignor:id,class_id', 'consignor.schoolClass:id,name', 'product:id,status,stock,price', 'payouts']);
        $sales = self::sales($consignments->pluck('id'));

        return array_values($consignments->map(function (StoreConsignment $consignment) use ($sales): array {
            $sold = $sales[$consignment->id] ?? ['quantity' => 0, 'gross' => 0];
            $commission = self::commission($sold['gross'], $consignment->commission_rate);
            $paidAmount = (int) $consignment->payouts->sum('amount');
            $lastPayout = $consignment->payouts->sortByDesc('id')->first();

            return [
                'id' => $consignment->id,
                'store' => $consignment->seller->name,
                'consignor' => [
                    'id' => $consignment->consignor_id,
                    'name' => $consignment->consignor_name,
                    'detail' => $consignment->consignor->schoolClass->name ?? match ($consignment->consignor_type) {
                        StoreConsignment::STUDENT => 'Siswa',
                        StoreConsignment::STAFF => 'Guru/staf',
                        default => 'Wali murid/alumni',
                    },
                    'type' => $consignment->consignor_type,
                ],
                'product_id' => $consignment->product_id,
                'product_name' => $consignment->product_name,
                'product_status' => $consignment->product?->status->value,
                'stock' => $consignment->product->stock ?? 0,
                'price' => $consignment->price,
                'price_now' => $consignment->product->price ?? $consignment->price,
                'can_discount' => $consignment->unsold === self::DISCOUNT && self::discountOpen(),
                'daily_quantity' => $consignment->daily_quantity,
                'commission_rate' => $consignment->commission_rate,
                'unsold' => $consignment->unsold,
                'status' => ['code' => $consignment->status->value, 'label' => $consignment->status->label()],
                'note' => $consignment->note,
                'response' => $consignment->response,
                'created_at' => $consignment->created_at?->toIso8601String(),
                'sold' => $sold['quantity'],
                'gross' => $sold['gross'],
                'commission' => $commission,
                'paid' => $paidAmount,
                'last_payout' => $lastPayout === null ? null : [
                    'method' => $lastPayout->method->label(),
                    'date' => $lastPayout->created_at?->toIso8601String(),
                ],
                'unpaid' => max(0, $sold['gross'] - $commission - $paidAmount),
            ];
        })->all());
    }

    /**
     * Pays the consignor, never more than the store owes.
     */
    public static function pay(StoreConsignment $consignment, int $amount, PaymentMethod $method): void
    {
        DB::transaction(function () use ($consignment, $amount, $method): void {
            $current = StoreConsignment::query()->lockForUpdate()->findOrFail($consignment->id);

            if ($amount > self::unpaid($current)) {
                throw ValidationException::withMessages([
                    'amount' => 'Jumlahnya melebihi yang belum dibayar. Muat ulang halaman ini.',
                ]);
            }

            $current->payouts()->create(['amount' => $amount, 'method' => $method]);
        });
    }

    public static function unpaid(StoreConsignment $consignment): int
    {
        $gross = self::sales(collect([$consignment->id]))[$consignment->id]['gross'] ?? 0;

        return max(0, $gross - self::commission($gross, $consignment->commission_rate) - (int) $consignment->payouts()->sum('amount'));
    }

    /**
     * Starts the agreement. The goods become a draft product of the store,
     * empty until the first delivery; the seller completes and publishes it.
     */
    public static function activate(StoreConsignment $consignment): void
    {
        $categoryId = Category::query()->orderBy('id')->value('id');

        if ($categoryId === null) {
            throw ValidationException::withMessages(['consignment' => 'Belum ada kategori produk. Hubungi admin.']);
        }

        $product = Product::query()->create([
            'seller_id' => $consignment->seller_id,
            'category_id' => $categoryId,
            'name' => $consignment->product_name,
            'slug' => ProductSlug::unique($consignment->product_name),
            'description' => "Titipan {$consignment->consignor_name}.",
            'price' => $consignment->price,
            'stock' => 0,
            'sales_method' => ProductSalesMethod::SelfManaged,
            'fulfillment_type' => ProductFulfillmentType::ReadyStock,
            'status' => ProductStatus::Draft,
        ]);

        $consignment->update(['product_id' => $product->id, 'status' => StoreConsignmentStatus::Active]);
    }

    /**
     * Takes back an offer, or ends a running agreement.
     */
    public static function end(StoreConsignment $consignment): void
    {
        self::change(
            $consignment,
            [StoreConsignmentStatus::Offered, StoreConsignmentStatus::Active],
            function (StoreConsignment $current): void {
                $current->update(['status' => StoreConsignmentStatus::Ended, 'ended_at' => now()]);
                $product = Product::query()->lockForUpdate()->find($current->product_id);

                // The goods go back to their owner, so nothing is left to sell.
                $product?->update(['stock' => 0]);
                $product?->variants()->update(['stock' => 0]);
            },
        );
    }

    /**
     * Changes an agreement that is still in one of the given states, so two
     * people answering at once can not both win.
     *
     * @param  list<StoreConsignmentStatus>  $from
     * @param  Closure(StoreConsignment): void  $change
     */
    public static function change(StoreConsignment $consignment, array $from, Closure $change): void
    {
        DB::transaction(function () use ($consignment, $from, $change): void {
            $current = StoreConsignment::query()->lockForUpdate()->findOrFail($consignment->id);

            if (! in_array($current->status, $from, true)) {
                throw ValidationException::withMessages([
                    'consignment' => 'Titipan ini sudah berubah. Muat ulang halaman ini.',
                ]);
            }

            $change($current);
        });
    }

    /**
     * Goods of a running agreement sell at the price its consignor agreed to.
     */
    public static function isOnShelf(Product $product): bool
    {
        return StoreConsignment::query()
            ->where('product_id', $product->id)
            ->where('status', StoreConsignmentStatus::Active)
            ->exists();
    }

    /**
     * Lowers the price for the rest of the day, or puts it back with 0.
     */
    public static function discount(StoreConsignment $consignment, int $percent): void
    {
        self::change($consignment, [StoreConsignmentStatus::Active], function (StoreConsignment $current) use ($percent): void {
            if ($percent > 0 && ($current->unsold !== self::DISCOUNT || ! self::discountOpen())) {
                throw ValidationException::withMessages([
                    'percent' => 'Diskon hanya bisa setelah jam 13.00 untuk penitip yang menyetujuinya.',
                ]);
            }

            $product = Product::query()->lockForUpdate()->find($current->product_id);
            $product?->update([
                'price' => max(1, (int) round($current->price * (100 - $percent) / 100)),
                'original_price' => $percent > 0 ? $current->price : null,
            ]);
        });
    }

    /**
     * Takes unsold goods off the shelf and says how many there were.
     */
    public static function returnLeftovers(StoreConsignment $consignment): int
    {
        $count = 0;

        self::change($consignment, [StoreConsignmentStatus::Active], function (StoreConsignment $current) use (&$count): void {
            $product = Product::query()->lockForUpdate()->find($current->product_id);
            $count = $product->stock ?? 0;
            $product?->update(['stock' => 0]);
        });

        return $count;
    }

    /**
     * Tells each store which consigned goods are still on its shelf.
     */
    public static function remind(string $unsold): int
    {
        $stores = StoreConsignment::query()
            ->with('product:id,stock')
            ->where('status', StoreConsignmentStatus::Active)
            ->where('unsold', $unsold)
            ->whereRelation('product', fn ($query) => $query
                ->where('stock', '>', 0)
                ->where('status', ProductStatus::Approved))
            ->orderBy('id')
            ->get()
            ->groupBy('seller_id');
        $day = now(OpeningHours::TIMEZONE)->toDateString();

        foreach ($stores as $sellerId => $consignments) {
            $names = $consignments->take(3)->map(fn (StoreConsignment $consignment): string => "{$consignment->product_name} ".($consignment->product->stock ?? 0).' pcs')->implode(', ');
            $more = $consignments->count() > 3 ? ', dan '.($consignments->count() - 3).' lainnya' : '';

            NotificationDispatch::toUser((int) $sellerId, 'product', "store-consignment-unsold:{$unsold}:{$day}", [
                'title' => self::REMINDERS[$unsold],
                'description' => "Masih sisa: {$names}{$more}.",
                'href' => route('seller.consignments.index', ['tab' => 'consignors'], false),
            ]);
        }

        return $stores->count();
    }

    /**
     * Discounts last until the end of the day.
     */
    public static function resetDiscounts(): int
    {
        $discounted = StoreConsignment::query()
            ->where('status', StoreConsignmentStatus::Active)
            ->where('unsold', self::DISCOUNT)
            ->whereRelation('product', fn ($query) => $query->whereColumn('products.price', '<', 'store_consignments.price'))
            ->get();

        foreach ($discounted as $consignment) {
            self::discount($consignment, 0);
        }

        return $discounted->count();
    }

    private static function discountOpen(): bool
    {
        return now(OpeningHours::TIMEZONE)->hour >= self::DISCOUNT_HOUR;
    }

    private static function commission(int $gross, ?int $rate): int
    {
        return (int) round($gross * ($rate ?? 0) / 100);
    }

    /**
     * Paid, finished sales made while the agreement ran.
     *
     * @param  Collection<int, int>  $ids
     * @return array<int, array{quantity: int, gross: int}>
     */
    private static function sales(Collection $ids): array
    {
        $sales = [];
        $rows = DB::table('store_consignments')
            ->join('order_items', fn (JoinClause $join) => $join
                ->on('order_items.product_id', '=', 'store_consignments.product_id')
                ->where(fn (JoinClause $when) => $when
                    ->whereNull('store_consignments.ended_at')
                    ->orWhereColumn('order_items.created_at', '<=', 'store_consignments.ended_at')))
            ->whereIn('store_consignments.id', $ids)
            ->where('order_items.status', OrderItemStatus::Completed->value)
            ->where('order_items.payment_status', PaymentStatus::Paid->value)
            ->groupBy('store_consignments.id')
            ->selectRaw('store_consignments.id, sum(order_items.quantity) as quantity, sum(order_items.subtotal) as gross')
            ->get();

        foreach ($rows as $row) {
            $sales[(int) $row->id] = ['quantity' => (int) $row->quantity, 'gross' => (int) $row->gross];
        }

        return $sales;
    }
}
