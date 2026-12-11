<?php

namespace App\Models;

use App\Enums\UserRole;
use App\Models\Concerns\PausesSales;
use App\Support\SystemActor;
use App\Support\UploadedMedia;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\TwoFactorAuthenticatable;

/**
 * Role, up_jurusan_id and major_group_id are intentionally NOT mass-assignable: every flow sets
 * them explicitly (see CreateNewUser, AdminUserController::store,
 * AdminJurusanUpJurusanController) so crafted requests cannot escalate privilege
 * or reassign UP Jurusan ownership via fill().
 *
 * @property int $id
 * @property string $name
 * @property string $email
 * @property UserRole $role
 * @property string $password
 * @property string|null $avatar_path
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property int|null $position_id
 * @property int|null $class_id
 * @property int|null $up_jurusan_id
 * @property int|null $major_group_id
 * @property Carbon|null $expires_at
 * @property list<string>|null $picket_access
 * @property bool $must_change_password
 * @property Carbon|null $feedback_asked_at
 * @property bool $feedback_muted
 * @property string|null $phone
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'phone', 'password', 'position_id', 'class_id'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, PausesSales, TwoFactorAuthenticatable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'role' => UserRole::class,
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
            'expires_at' => 'datetime',
            'picket_access' => 'array',
            'must_change_password' => 'boolean',
            'feedback_asked_at' => 'datetime',
            'feedback_muted' => 'boolean',
        ];
    }

    public const PICKET_FEATURES = ['pos', 'receiving', 'refunds'];

    public function avatarUrl(): ?string
    {
        return UploadedMedia::url($this->avatar_path);
    }

    /**
     * Features a department admin can switch off; every one is on unless set.
     */
    public function hasPicketAccess(string $feature): bool
    {
        return $this->picket_access === null || in_array($feature, $this->picket_access, true);
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->lessThanOrEqualTo(now());
    }

    public function sendPasswordResetNotification($token): void
    {
        if (strtolower((string) $this->email) === SystemActor::email() || $this->isExpired()) {
            return;
        }

        parent::sendPasswordResetNotification($token);
    }

    /**
     * @return BelongsTo<Position, $this>
     */
    public function position(): BelongsTo
    {
        return $this->belongsTo(Position::class);
    }

    /**
     * @return BelongsTo<SchoolClass, $this>
     */
    public function schoolClass(): BelongsTo
    {
        return $this->belongsTo(SchoolClass::class, 'class_id');
    }

    /**
     * @return BelongsTo<UpJurusan, $this>
     */
    public function upJurusan(): BelongsTo
    {
        return $this->belongsTo(UpJurusan::class);
    }

    /**
     * The department an admin jurusan answers for.
     *
     * @return BelongsTo<MajorGroup, $this>
     */
    public function majorGroup(): BelongsTo
    {
        return $this->belongsTo(MajorGroup::class);
    }

    /**
     * @return HasOne<SchoolMember, $this>
     */
    public function schoolMember(): HasOne
    {
        return $this->hasOne(SchoolMember::class);
    }

    /**
     * @return HasMany<Product, $this>
     */
    public function products(): HasMany
    {
        return $this->hasMany(Product::class, 'seller_id');
    }

    /**
     * @return HasMany<CartItem, $this>
     */
    public function cartItems(): HasMany
    {
        return $this->hasMany(CartItem::class);
    }

    /**
     * @return HasMany<Order, $this>
     */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    /**
     * @return HasMany<SellerApplication, $this>
     */
    public function sellerApplications(): HasMany
    {
        return $this->hasMany(SellerApplication::class);
    }

    /**
     * @return HasMany<NotificationDismissal, $this>
     */
    public function notificationDismissals(): HasMany
    {
        return $this->hasMany(NotificationDismissal::class);
    }

    /**
     * @return HasMany<BuyerViolation, $this>
     */
    public function buyerViolations(): HasMany
    {
        return $this->hasMany(BuyerViolation::class);
    }

    /**
     * @return HasMany<Sanction, $this>
     */
    public function sanctions(): HasMany
    {
        return $this->hasMany(Sanction::class);
    }
}
