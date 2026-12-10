<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $store_consignment_id
 * @property int $amount
 * @property PaymentMethod $method
 * @property Carbon|null $created_at
 */
#[Fillable(['store_consignment_id', 'amount', 'method'])]
class StoreConsignmentPayout extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['amount' => 'integer', 'method' => PaymentMethod::class];
    }
}
