<?php

namespace App\Models;

use App\Enums\ReviewStatus;
use App\Support\UploadedMedia;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $product_id
 * @property int $user_id
 * @property int $rating
 * @property ReviewStatus $status
 * @property string|null $rejection_reason
 * @property string|null $comment
 * @property list<string>|null $photos
 * @property bool $is_anonymous
 * @property Product $product
 * @property User $user
 */
#[Fillable(['product_id', 'user_id', 'rating', 'status', 'rejection_reason', 'comment', 'photos', 'is_anonymous'])]
class Review extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'rating' => 'integer',
            'photos' => 'array',
            'is_anonymous' => 'boolean',
            'status' => ReviewStatus::class,
        ];
    }

    /**
     * @return list<string>
     */
    public function photoUrls(): array
    {
        return array_values(array_filter(array_map(UploadedMedia::url(...), $this->photos ?? [])));
    }

    /**
     * @return BelongsTo<Product, $this>
     */
    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
