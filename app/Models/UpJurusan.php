<?php

namespace App\Models;

use App\Enums\UserRole;
use App\Models\Concerns\PausesSales;
use Database\Factories\UpJurusanFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $admin_jurusan_id
 * @property string $name
 * @property string|null $description
 * @property string|null $photo_path
 * @property string|null $category
 * @property string|null $location
 * @property array{mon_thu: array{open: string, close: string}|null, fri: array{open: string, close: string}|null, sat: array{open: string, close: string}|null, sun: array{open: string, close: string}|null}|null $opening_hours
 * @property string|null $pre_order_cutoff
 * @property bool $allows_pre_orders
 * @property bool $accepts_consignment
 * @property Carbon|null $created_at
 * @property User $adminJurusan
 * @property Collection<int, User> $picketOfficers
 * @property Collection<int, Product> $products
 */
#[Fillable(['admin_jurusan_id', 'name', 'description'])]
class UpJurusan extends Model
{
    /** @use HasFactory<UpJurusanFactory> */
    use HasFactory, PausesSales;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'opening_hours' => 'array',
            'allows_pre_orders' => 'boolean',
            'accepts_consignment' => 'boolean',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function adminJurusan(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admin_jurusan_id');
    }

    /**
     * @return HasMany<UpJurusanConsignment, $this>
     */
    public function consignments(): HasMany
    {
        return $this->hasMany(UpJurusanConsignment::class);
    }

    /**
     * @return HasMany<UpJurusanSemester, $this>
     */
    public function semesters(): HasMany
    {
        return $this->hasMany(UpJurusanSemester::class);
    }

    /**
     * @return HasMany<User, $this>
     */
    public function picketOfficers(): HasMany
    {
        return $this->hasMany(User::class)->where('role', UserRole::PicketOfficer);
    }

    /**
     * @return HasMany<Product, $this>
     */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }
}
