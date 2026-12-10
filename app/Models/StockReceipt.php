<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Goods a seller received from a supplier.
 *
 * @property int $id
 * @property int $seller_id
 * @property string|null $supplier
 * @property Carbon $received_on
 * @property int $total_cost
 * @property string|null $photo_path
 * @property Carbon|null $created_at
 */
#[Fillable(['seller_id', 'supplier', 'received_on', 'total_cost', 'photo_path'])]
class StockReceipt extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['received_on' => 'date', 'total_cost' => 'integer'];
    }

    /**
     * @return HasMany<StockReceiptItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(StockReceiptItem::class);
    }
}
