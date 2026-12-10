<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $stock_receipt_id
 * @property int|null $product_id
 * @property int|null $product_variant_id
 * @property string $product_name
 * @property int $quantity
 * @property int $unit_cost
 * @property StockReceipt $receipt
 */
#[Fillable(['stock_receipt_id', 'product_id', 'product_variant_id', 'product_name', 'quantity', 'unit_cost'])]
class StockReceiptItem extends Model
{
    public $timestamps = false;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['quantity' => 'integer', 'unit_cost' => 'integer'];
    }

    /**
     * @return BelongsTo<StockReceipt, $this>
     */
    public function receipt(): BelongsTo
    {
        return $this->belongsTo(StockReceipt::class, 'stock_receipt_id');
    }
}
