<?php

namespace App\Support;

use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Validation\ValidationException;

/**
 * Single rule for which variant a purchase line refers to: a product with
 * variants needs one of its own variants, a product without variants takes
 * none. Shared by cart, buy-now and checkout.
 */
class ProductVariantSelection
{
    public static function resolve(Product $product, mixed $variantId, string $attribute = 'variant', bool $lock = false): ?ProductVariant
    {
        $variantId = $variantId === null || $variantId === '' ? null : (int) $variantId;

        if (! $product->hasVariants()) {
            if ($variantId !== null) {
                throw ValidationException::withMessages([
                    $attribute => "Produk {$product->name} tidak memiliki varian.",
                ]);
            }

            return null;
        }

        if ($variantId === null) {
            $label = mb_strtolower($product->variant_label ?: 'varian');

            throw ValidationException::withMessages([
                $attribute => "Pilih {$label} untuk {$product->name} terlebih dahulu.",
            ]);
        }

        $variant = ProductVariant::query()
            ->where('product_id', $product->id)
            ->when($lock, fn ($query) => $query->lockForUpdate())
            ->find($variantId);

        if ($variant === null) {
            throw ValidationException::withMessages([
                $attribute => "Varian yang dipilih tidak tersedia untuk {$product->name}.",
            ]);
        }

        return $variant;
    }

    /**
     * Why an existing cart line can not be bought as-is (a line saved before
     * the product got variants has no variant yet).
     *
     * @return list<string>
     */
    public static function invalidReasons(Product $product, ?ProductVariant $variant): array
    {
        if ($variant === null && $product->hasVariants()) {
            $label = mb_strtolower($product->variant_label ?: 'varian');

            return ["Pilih {$label} produk ini lagi dari halaman produk."];
        }

        return [];
    }

    /**
     * @return array{label: string|null, options: array<int, array{id: int, name: string, sku: string|null, price: int, stock: int}>}
     */
    public static function optionsPayload(Product $product): array
    {
        return [
            'label' => $product->variant_label,
            'options' => $product->variants
                ->map(fn (ProductVariant $variant): array => $variant->payload($product))
                ->values()
                ->all(),
        ];
    }

    /**
     * @return array{id: int, name: string, label: string|null}|null
     */
    public static function linePayload(Product $product, ?ProductVariant $variant): ?array
    {
        return $variant === null ? null : [
            'id' => $variant->id,
            'name' => $variant->name,
            'label' => $product->variant_label,
        ];
    }
}
