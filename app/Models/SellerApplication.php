<?php

namespace App\Models;

use Database\Factories\SellerApplicationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $user_id
 * @property string $store_name
 * @property string $phone
 * @property string $product_plan
 * @property string|null $reason
 * @property string $status
 * @property int|null $reviewed_by
 * @property Carbon|null $reviewed_at
 * @property string|null $rejection_reason
 * @property array{items: list<string>, message: string|null, deadline: string|null, asked_at: string}|null $document_request
 * @property list<array{label: string, path: string}>|null $documents
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['user_id', 'store_name', 'phone', 'product_plan', 'reason', 'status', 'reviewed_by', 'reviewed_at', 'rejection_reason', 'document_request', 'documents'])]
class SellerApplication extends Model
{
    /** @use HasFactory<SellerApplicationFactory> */
    use HasFactory;

    public const PENDING = 'pending';

    public const APPROVED = 'approved';

    public const REJECTED = 'rejected';

    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
            'document_request' => 'array',
            'documents' => 'array',
        ];
    }

    /**
     * @return list<array{label: string, url: string}>
     */
    public function documentLinks(): array
    {
        return array_map(fn (array $document, int $index): array => [
            'label' => $document['label'],
            'url' => route('seller-application.documents.show', [$this->id, $index], false),
        ], $this->documents ?? [], array_keys($this->documents ?? []));
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
