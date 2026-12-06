<?php

namespace App\Models;

use Database\Factories\SchoolMemberFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * School-provisioned roster entry for students (NIS) and teachers (NIP).
 * user_id is intentionally NOT mass-assignable so account claiming always goes
 * through verified registration logic.
 *
 * @property int $id
 * @property int $position_id
 * @property string $identity_number
 * @property string $name
 * @property int|null $class_id
 * @property int|null $user_id
 * @property Carbon|null $expires_at
 * @property Carbon|null $graduated_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Position $position
 * @property SchoolClass|null $schoolClass
 * @property User|null $user
 */
#[Fillable(['position_id', 'identity_number', 'name', 'class_id'])]
class SchoolMember extends Model
{
    /** @use HasFactory<SchoolMemberFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'graduated_at' => 'datetime',
        ];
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
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function isActivated(): bool
    {
        return $this->user_id !== null;
    }

    public function isGraduated(): bool
    {
        return $this->graduated_at !== null;
    }

    public function isExpired(): bool
    {
        return $this->graduated_at !== null
            || ($this->expires_at !== null && $this->expires_at->lessThanOrEqualTo(now()));
    }

    public static function normalizeIdentityNumber(string $value): string
    {
        $trimmed = trim($value);

        return preg_replace('/\s+/', '', $trimmed) ?? $trimmed;
    }
}
