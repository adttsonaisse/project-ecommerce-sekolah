<?php

namespace App\Http\Controllers;

use App\Enums\OrderItemStatus;
use App\Enums\ReviewStatus;
use App\Events\ReviewPendingModeration;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use App\Support\UploadedMedia;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

class BuyerReviewController extends Controller
{
    private const MAX_PHOTOS = 4;

    public function store(Request $request, Product $product): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $this->validatePayload($request);

        self::assertNotProductOwner($product, $user);
        self::assertHasCompletedPurchase($product, $user);
        self::assertNotReviewedYet($product, $user);

        $photos = $this->storePhotos($request);

        try {
            $review = Review::query()->create([
                'photos' => $photos,
                'is_anonymous' => $validated['is_anonymous'],
                'product_id' => $product->id,
                'user_id' => $user->id,
                'rating' => $validated['rating'],
                'status' => ReviewStatus::Pending,
                'comment' => $validated['comment'] ?? null,
            ]);
        } catch (UniqueConstraintViolationException) {
            array_map(UploadedMedia::delete(...), $photos);

            // A concurrent submit won the unique (product, user) race; the
            // buyer effectively already has their review in place.
            return redirect()
                ->route('catalog.show', $product)
                ->with('success', 'Ulasan berhasil dikirim. Terima kasih!');
        }

        ReviewPendingModeration::dispatch(
            reviewId: $review->id,
            productName: $product->name,
            productSlug: $product->slug,
            buyerName: $user->name,
        );

        return redirect()
            ->route('catalog.show', $product)
            ->with('success', 'Ulasan berhasil dikirim dan menunggu moderasi. Terima kasih!');
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        self::assertNotProductOwner($product, $user);

        /** @var Review|null $review */
        $review = Review::query()
            ->where('product_id', $product->id)
            ->where('user_id', $user->id)
            ->first();

        abort_unless($review !== null, 404);

        $validated = $this->validatePayload($request);

        // Photos the buyer keeps are sent back as their stored names.
        $current = $review->photos ?? [];
        $kept = array_values(array_intersect($current, $validated['keep_photos']));
        $photos = [...$kept, ...$this->storePhotos($request, self::MAX_PHOTOS - count($kept))];

        // Edited content always re-enters moderation.
        $review->update([
            'photos' => $photos,
            'is_anonymous' => $validated['is_anonymous'],
            'rating' => $validated['rating'],
            'status' => ReviewStatus::Pending,
            'rejection_reason' => null,
            'comment' => $validated['comment'] ?? null,
        ]);

        array_map(UploadedMedia::delete(...), array_diff($current, $kept));

        ReviewPendingModeration::dispatch(
            reviewId: $review->id,
            productName: $product->name,
            productSlug: $product->slug,
            buyerName: $user->name,
        );

        return redirect()
            ->route('catalog.show', $product)
            ->with('success', 'Ulasan berhasil diperbarui dan menunggu moderasi.');
    }

    /**
     * @return array{rating: int, comment: string|null, is_anonymous: bool, keep_photos: list<string>}
     */
    private function validatePayload(Request $request): array
    {
        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:1000'],
            'is_anonymous' => ['nullable', 'boolean'],
            'photos' => ['nullable', 'array', 'max:'.self::MAX_PHOTOS],
            'photos.*' => UploadedMedia::IMAGE_RULES,
            'keep_photos' => ['nullable', 'array', 'max:'.self::MAX_PHOTOS],
            'keep_photos.*' => ['string', 'max:255'],
        ], [
            'photos.max' => 'Maksimal '.self::MAX_PHOTOS.' foto.',
            'photos.*.max' => 'Ukuran foto maksimal 2 MB.',
        ]);

        return [
            'rating' => (int) $validated['rating'],
            'comment' => $validated['comment'] ?? null,
            'is_anonymous' => (bool) ($validated['is_anonymous'] ?? false),
            'keep_photos' => array_values($validated['keep_photos'] ?? []),
        ];
    }

    /**
     * @return list<string>
     */
    private function storePhotos(Request $request, int $limit = self::MAX_PHOTOS): array
    {
        return array_map(
            fn (UploadedFile $photo): string => UploadedMedia::store($photo, 'reviews'),
            array_slice(array_values($request->file('photos', [])), 0, max(0, $limit)),
        );
    }

    private static function assertNotProductOwner(Product $product, User $user): void
    {
        if ($product->seller_id !== null && (int) $product->seller_id === (int) $user->id) {
            throw ValidationException::withMessages([
                'review' => 'Anda tidak dapat memberi ulasan pada produk Anda sendiri.',
            ])->redirectTo(route('catalog.show', $product));
        }
    }

    private static function assertHasCompletedPurchase(Product $product, User $user): void
    {
        $hasCompleted = OrderItem::query()
            ->where('product_id', $product->id)
            ->where('status', OrderItemStatus::Completed)
            ->whereHas('order', fn ($query) => $query->where('user_id', $user->id))
            ->exists();

        if (! $hasCompleted) {
            throw ValidationException::withMessages([
                'review' => 'Selesaikan pesanan produk ini terlebih dahulu untuk memberi ulasan.',
            ])->redirectTo(route('catalog.show', $product));
        }
    }

    private static function assertNotReviewedYet(Product $product, User $user): void
    {
        $alreadyReviewed = Review::query()
            ->where('product_id', $product->id)
            ->where('user_id', $user->id)
            ->exists();

        if ($alreadyReviewed) {
            throw ValidationException::withMessages([
                'review' => 'Kamu sudah memberi ulasan untuk produk ini.',
            ])->redirectTo(route('catalog.show', $product));
        }
    }
}
