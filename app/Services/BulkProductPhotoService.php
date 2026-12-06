<?php

namespace App\Services;

use App\Enums\ProductStatus;
use App\Events\ProductPendingModeration;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class BulkProductPhotoService
{
    /**
     * @return array<int, UploadedFile>
     */
    public static function extractUploadedPhotos(Request $request): array
    {
        $rawPhotos = $request->file('photos');
        if (! is_array($rawPhotos)) {
            return [];
        }

        /** @var array<int, UploadedFile> $photosByProductId */
        $photosByProductId = [];

        foreach ($rawPhotos as $key => $file) {
            $photosByProductId[(int) $key] = $file;
        }

        return $photosByProductId;
    }

    /**
     * Store uploaded bulk photos onto R2 and optionally publish Draft products.
     *
     * @param  Collection<int, Product>  $ownedProducts
     * @param  array<int, UploadedFile>  $photosByProductId
     * @param  array<int, int>  $targetProductIds
     * @return array{uploaded: int, published: int, missing_photo: int}
     */
    public function process(
        Collection $ownedProducts,
        array $photosByProductId,
        array $targetProductIds,
        string $action,
        string $mode,
        ?User $seller = null,
    ): array {
        $productsById = $ownedProducts->keyBy('id');

        /** @var array<int, string> $newlyStoredPaths */
        $newlyStoredPaths = [];
        /** @var array<int, string> $oldPathsToDelete */
        $oldPathsToDelete = [];
        $uploaded = 0;
        $published = 0;
        $missingPhoto = 0;

        /** @var array<int, Product> $submittedForModeration */
        $submittedForModeration = [];

        try {
            foreach ($photosByProductId as $productId => $file) {
                $product = $productsById->get((int) $productId);
                if (! $product instanceof Product) {
                    continue;
                }

                $stored = $file->store('products', 'r2');
                if ($stored === false) {
                    throw new \RuntimeException('Gagal menyimpan foto produk ke storage.');
                }

                if ($product->image !== null && $product->image !== '') {
                    $oldPathsToDelete[] = $product->image;
                }

                $newlyStoredPaths[(int) $productId] = $stored;
                $uploaded++;
            }

            DB::transaction(function () use (
                $productsById,
                $newlyStoredPaths,
                $targetProductIds,
                $action,
                $mode,
                &$published,
                &$missingPhoto,
                &$submittedForModeration
            ): void {
                foreach ($newlyStoredPaths as $productId => $storedPath) {
                    /** @var Product $product */
                    $product = $productsById->get($productId);
                    $product->image = $storedPath;
                    $product->save();
                }

                if ($action !== 'publish') {
                    return;
                }

                foreach (array_unique($targetProductIds) as $productId) {
                    $product = $productsById->get((int) $productId);
                    if (! $product instanceof Product || $product->status !== ProductStatus::Draft) {
                        continue;
                    }

                    if ($product->image === null || $product->image === '') {
                        $missingPhoto++;

                        continue;
                    }

                    if ($mode === 'up_jurusan') {
                        $product->status = ProductStatus::Approved;
                        $product->save();
                        $published++;
                    } else {
                        $product->status = ProductStatus::Pending;
                        $product->save();
                        $submittedForModeration[] = $product;
                        $published++;
                    }
                }
            });
        } catch (\Throwable $exception) {
            foreach ($newlyStoredPaths as $orphanedPath) {
                if (Storage::disk('r2')->delete($orphanedPath) === false) {
                    Log::warning('Failed to clean up orphaned bulk product photo', [
                        'path' => $orphanedPath,
                    ]);
                }
            }

            throw $exception;
        }

        foreach ($oldPathsToDelete as $oldPath) {
            if (Storage::disk('r2')->delete($oldPath) === false) {
                Log::warning('Failed to delete replaced bulk product photo', [
                    'path' => $oldPath,
                ]);
            }
        }

        if ($seller !== null) {
            foreach ($submittedForModeration as $product) {
                ProductPendingModeration::dispatch(
                    productId: $product->id,
                    productName: $product->name,
                    sellerId: $seller->id,
                    sellerName: $seller->name,
                );
            }
        }

        return [
            'uploaded' => $uploaded,
            'published' => $published,
            'missing_photo' => $missingPhoto,
        ];
    }
}
