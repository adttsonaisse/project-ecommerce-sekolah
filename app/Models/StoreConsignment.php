<?php

namespace App\Models;

use App\Enums\StoreConsignmentStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Someone else's goods sold through a seller's own store.
 *
 * @property int $id
 * @property int $seller_id
 * @property int|null $consignor_id
 * @property string $consignor_name
 * @property string $consignor_type
 * @property int|null $product_id
 * @property string $product_name
 * @property int $price
 * @property int $daily_quantity
 * @property int|null $commission_rate
 * @property string|null $unsold
 * @property StoreConsignmentStatus $status
 * @property string|null $note
 * @property string|null $response
 * @property Carbon|null $ended_at
 * @property Carbon|null $created_at
 * @property User $seller
 * @property User|null $consignor
 * @property Product|null $product
 */
#[Fillable(['seller_id', 'consignor_id', 'consignor_name', 'consignor_type', 'product_id', 'product_name', 'price', 'daily_quantity', 'commission_rate', 'unsold', 'status', 'note', 'response', 'ended_at'])]
class StoreConsignment extends Model
{
    /** Consignor types; people outside the school's accounts sign on paper. */
    public const string STUDENT = 'student';

    public const string STAFF = 'staff';

    public const string OUTSIDE = 'outside';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price' => 'integer',
            'daily_quantity' => 'integer',
            'commission_rate' => 'integer',
            'status' => StoreConsignmentStatus::class,
            'ended_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function consignor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'consignor_id');
    }

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * @return HasMany<StoreConsignmentPayout, $this>
     */
    public function payouts(): HasMany
    {
        return $this->hasMany(StoreConsignmentPayout::class);
    }
}
