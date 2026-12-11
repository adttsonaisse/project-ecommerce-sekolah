<?php

namespace App\Models;

use App\Enums\FeedbackType;
use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * What someone at school thinks of the app.
 *
 * @property int $id
 * @property int|null $user_id
 * @property UserRole $role
 * @property FeedbackType|null $type Empty for a bare rating.
 * @property int|null $rating
 * @property string|null $message
 * @property string|null $photo_path
 * @property string|null $page
 * @property string|null $device
 * @property string|null $trigger
 * @property Carbon|null $telegram_sent_at
 * @property Carbon $created_at
 * @property User|null $user
 */
#[Table('app_feedback')]
#[Fillable(['user_id', 'role', 'type', 'rating', 'message', 'photo_path', 'page', 'device', 'trigger'])]
class AppFeedback extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'role' => UserRole::class,
            'type' => FeedbackType::class,
            'telegram_sent_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function typeLabel(): string
    {
        return $this->type?->label() ?? 'Penilaian';
    }

    public function roleLabel(): string
    {
        return self::labelOf($this->role);
    }

    public static function labelOf(UserRole $role): string
    {
        return match ($role) {
            UserRole::Admin => 'Admin sekolah',
            UserRole::AdminJurusan => 'Admin jurusan',
            UserRole::Buyer => 'Pembeli',
            UserRole::Seller => 'Penjual',
            UserRole::PicketOfficer => 'Petugas piket',
        };
    }
}
