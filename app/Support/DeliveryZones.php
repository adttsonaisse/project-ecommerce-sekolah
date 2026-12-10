<?php

namespace App\Support;

use App\Models\Setting;

/**
 * Places buyers can have an order delivered to, each with its own fee.
 * Without any active zone, delivery uses the order-value tiers alone.
 *
 * @phpstan-type Zone array{id: string, name: string, covers: string|null, fee: int, eta: string|null, breaks_only: bool, tiered: bool, active: bool}
 */
class DeliveryZones
{
    public const string KEY = 'delivery_zones';

    public const int MAX = 20;

    /** Leaves room for the zone's name in the order's location. */
    public const int MAX_LOCATION = 160;

    /**
     * @return list<Zone>
     */
    public static function all(): array
    {
        $raw = Setting::query()->where('key', self::KEY)->value('value');
        $zones = is_string($raw) ? json_decode($raw, true) : null;

        return is_array($zones) ? array_values($zones) : [];
    }

    /**
     * @return list<Zone>
     */
    public static function active(): array
    {
        return array_values(array_filter(self::all(), fn (array $zone): bool => $zone['active']));
    }

    /**
     * @param  list<Zone>  $zones
     */
    public static function save(array $zones): void
    {
        Setting::query()->updateOrCreate(['key' => self::KEY], ['value' => json_encode($zones)]);
    }

    /**
     * The zone's fee. A tiered zone gets the order-value fee once the buyer
     * spends enough for a cheaper one.
     *
     * @param  Zone  $zone
     * @return array{fee: int, min_spend: int|null}
     */
    public static function fee(array $zone, int $subtotal): array
    {
        $tier = $zone['tiered'] ? DeliveryFeeService::matchingTier($subtotal) : null;

        if ($tier !== null && $tier['min_spend'] > 0 && $tier['fee'] < $zone['fee']) {
            return ['fee' => $tier['fee'], 'min_spend' => $tier['min_spend']];
        }

        return ['fee' => $zone['fee'], 'min_spend' => null];
    }

    /**
     * Where to bring the order, as everyone who handles it reads it.
     *
     * @param  Zone  $zone
     */
    public static function location(array $zone, string $place): string
    {
        return "{$zone['name']} · {$place}".($zone['breaks_only'] ? ' (saat istirahat)' : '');
    }
}
