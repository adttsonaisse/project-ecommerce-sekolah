<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class NotificationPreference extends Model
{
    /**
     * Types a user can switch off. 'promotion' is left out on purpose:
     * nothing sends it (the enum case stays for DB compatibility).
     *
     * @var list<string>
     */
    public const TYPES = ['order', 'stock', 'product', 'review', 'payment', 'system'];

    protected $fillable = [
        'user_id',
        'type',
        'in_app_enabled',
        'email_enabled',
    ];

    protected $casts = [
        'in_app_enabled' => 'boolean',
        'email_enabled' => 'boolean',
    ];

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Whether in-app notifications of a type may be delivered to the user.
     * Absence of a preference row means opted-in (default enabled).
     */
    public static function allowsInApp(int $userId, string $type): bool
    {
        return ! static::query()
            ->where('user_id', $userId)
            ->where('type', $type)
            ->where('in_app_enabled', false)
            ->exists();
    }

    /**
     * Whether email notifications of a type may be delivered to the user.
     * Absence of a preference row means opted-in (default enabled).
     */
    public static function allowsEmail(int $userId, string $type): bool
    {
        return ! static::query()
            ->where('user_id', $userId)
            ->where('type', $type)
            ->where('email_enabled', false)
            ->exists();
    }

    /**
     * In-app switch state per type; a missing row means opted in.
     *
     * @return array<string, bool>
     */
    public static function inAppMap(int $userId): array
    {
        $disabled = static::query()
            ->where('user_id', $userId)
            ->where('in_app_enabled', false)
            ->pluck('type')
            ->all();

        $map = [];
        foreach (self::TYPES as $type) {
            $map[$type] = ! in_array($type, $disabled, true);
        }

        return $map;
    }
}
