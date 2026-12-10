<?php

namespace App\Support;

use App\Enums\UpJurusanConsignmentStatus;
use App\Models\Product;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Whether buyers may order a product right now: sellers can pause their
 * store, and UP Jurusan units can pause online sales, set opening hours,
 * and limit pre-orders. Orders that already
 * exist are never affected.
 */
class SalesAvailability
{
    /**
     * Why each closed product can not be ordered, by product id.
     *
     * @param  iterable<int, Product>  $products
     * @return array<int, string>
     */
    public static function reasons(iterable $products): array
    {
        /** @var Collection<int, Product> $products */
        $products = collect($products)->keyBy('id');

        $unitsByProduct = self::unitsByProduct($products);
        $sellers = self::owners(User::class, $products, 'seller', $products->pluck('seller_id')->all());
        $units = self::owners(UpJurusan::class, $products, 'upJurusan', array_merge(...array_values($unitsByProduct)));

        $reasons = [];

        foreach ($products as $product) {
            $seller = $sellers->get($product->seller_id);

            if ($seller !== null && $seller->isSalesPaused()) {
                $reasons[$product->id] = self::pausedReason("Toko {$seller->name}", $seller->sales_pause_message);

                continue;
            }

            $closed = [];

            foreach ($unitsByProduct[$product->id] ?? [] as $unitId) {
                $unit = $units->get($unitId);
                $reason = $unit instanceof UpJurusan ? self::unitReason($unit, $product) : null;

                if ($reason === null) {
                    // One open unit is enough to take the order.
                    continue 2;
                }

                $closed[] = $reason;
            }

            if ($closed !== []) {
                $reasons[$product->id] = $closed[0];
            }
        }

        return $reasons;
    }

    public static function reasonFor(Product $product): ?string
    {
        return self::reasons([$product])[$product->id] ?? null;
    }

    public static function unitReason(UpJurusan $unit, ?Product $product = null): ?string
    {
        if ($unit->isSalesPaused()) {
            return self::pausedReason($unit->name, $unit->sales_pause_message);
        }

        if ($unit->opening_hours !== null && ! OpeningHours::isOpen($unit->opening_hours)) {
            return "{$unit->name} sedang tutup. ".OpeningHours::nextOpening($unit->opening_hours);
        }

        if ($product?->isPreOrder()) {
            if (! $unit->allows_pre_orders) {
                return "{$unit->name} sedang tidak menerima pre-order.";
            }

            $cutoff = $unit->pre_order_cutoff;

            if ($cutoff !== null && now(OpeningHours::TIMEZONE)->format('H:i') >= $cutoff) {
                return "Pre-order {$unit->name} hari ini ditutup pukul ".str_replace(':', '.', $cutoff).'. Coba lagi besok.';
            }
        }

        return null;
    }

    public static function assertOpen(Product $product, string $attribute = 'cart'): void
    {
        $reason = self::reasonFor($product);

        if ($reason !== null) {
            throw ValidationException::withMessages([$attribute => $reason]);
        }
    }

    private static function pausedReason(string $name, ?string $message): string
    {
        return "{$name} sedang tutup sementara.".(filled($message) ? " {$message}" : '');
    }

    /**
     * Sellers or units by id, reusing the ones already loaded with the
     * products when they carry the pause columns.
     *
     * @param  class-string<User>|class-string<UpJurusan>  $model
     * @param  Collection<int, Product>  $products
     * @param  array<int, int|null>  $ids
     * @return Collection<int, User|UpJurusan>
     */
    private static function owners(string $model, Collection $products, string $relation, array $ids): Collection
    {
        $ids = array_values(array_unique(array_filter($ids)));

        /** @var Collection<int, User|UpJurusan> $loaded */
        $loaded = $products
            ->filter(fn (Product $product): bool => $product->relationLoaded($relation))
            ->map(fn (Product $product) => $product->getRelation($relation))
            ->filter(fn ($owner): bool => $owner !== null && array_key_exists('sales_paused_at', $owner->getAttributes())
                && (! $owner instanceof UpJurusan || array_key_exists('opening_hours', $owner->getAttributes())))
            ->keyBy('id');
        $missing = array_values(array_diff($ids, $loaded->keys()->all()));

        if ($missing !== []) {
            foreach ($model::query()->whereIn('id', $missing)->get() as $owner) {
                $loaded->put($owner->id, $owner);
            }
        }

        return $loaded;
    }

    /**
     * The units that would hand each product over: the owner of UP-owned
     * products, or every unit holding a seller's consignment.
     *
     * @param  Collection<int, Product>  $products
     * @return array<int, list<int>>
     */
    private static function unitsByProduct(Collection $products): array
    {
        $units = $products
            ->filter(fn (Product $product): bool => $product->up_jurusan_id !== null)
            ->map(fn (Product $product): array => [(int) $product->up_jurusan_id])
            ->all();

        /** @var Collection<int, Product> $consigned */
        $consigned = $products->filter(
            fn (Product $product): bool => $product->up_jurusan_id === null && $product->usesConsignmentStock(),
        );

        // Reuse consignments the page already loaded.
        foreach ($consigned as $id => $product) {
            if (! $product->relationLoaded('upJurusanConsignments')) {
                continue;
            }

            $rows = $product->upJurusanConsignments->where('status', UpJurusanConsignmentStatus::Received);

            if ($rows->every(fn (UpJurusanConsignment $row): bool => $row->getAttribute('up_jurusan_id') !== null)) {
                $units[$id] = array_values(array_unique($rows->pluck('up_jurusan_id')->all()));
                $consigned->forget($id);
            }
        }

        if ($consigned->isNotEmpty()) {
            UpJurusanConsignment::query()
                ->whereIn('product_id', $consigned->keys())
                ->where('status', UpJurusanConsignmentStatus::Received)
                ->get(['product_id', 'up_jurusan_id'])
                ->groupBy('product_id')
                ->each(function (Collection $rows, int $productId) use (&$units): void {
                    $units[$productId] = array_values($rows->pluck('up_jurusan_id')->unique()->all());
                });
        }

        return $units;
    }
}
