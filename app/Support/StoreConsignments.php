<?php

namespace App\Support;

use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\StoreConsignmentStatus;
use App\Models\Category;
use App\Models\Product;
use App\Models\StoreConsignment;
use App\Models\StoreConsignmentPayout;
use Closure;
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
    /**
     * @param  Collection<int, StoreConsignment>  $consignments
     * @return list<array<string, mixed>>
     */
    public static function payload(Collection $consignments): array
    {
        $ids = $consignments->pluck('id');
        $sales = self::sales($ids);
        $paid = StoreConsignmentPayout::query()
            ->whereIn('store_consignment_id', $ids)
            ->toBase()
            ->selectRaw('store_consignment_id, sum(amount) as total')
            ->groupBy('store_consignment_id')
            ->pluck('total', 'store_consignment_id');

        return array_values($consignments->map(function (StoreConsignment $consignment) use ($sales, $paid): array {
            $sold = $sales[$consignment->id] ?? ['quantity' => 0, 'gross' => 0];
            $commission = self::commission($sold['gross'], $consignment->commission_rate);
            $paidAmount = (int) ($paid[$consignment->id] ?? 0);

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
                'unpaid' => max(0, $sold['gross'] - $commission - $paidAmount),
            ];
        })->all());
    }

    /**
     * Pays the consignor, never more than the store owes.
     */
    public static function pay(StoreConsignment $consignment, int $amount): void
    {
        DB::transaction(function () use ($consignment, $amount): void {
            $current = StoreConsignment::query()->lockForUpdate()->findOrFail($consignment->id);

            if ($amount > self::unpaid($current)) {
                throw ValidationException::withMessages([
                    'amount' => 'Jumlahnya melebihi yang belum dibayar. Muat ulang halaman ini.',
                ]);
            }

            $current->payouts()->create(['amount' => $amount]);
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
