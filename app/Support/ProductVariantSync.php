<?php

namespace App\Support;

use App\Enums\UpJurusanConsignmentStatus;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\UpJurusanConsignment;
use App\Models\User;
use Illuminate\Validation\ValidationException;

/**
 * Applies the variant rows of the seller product form to a product: creates,
 * updates and deletes variants, then re-derives the product price/stock.
 *
 * Consignment products keep their stock at the UP Jurusan, so a new variant
 * of such a product becomes a consignment request (its form stock is the
 * requested quantity) instead of variant stock.
 */
class ProductVariantSync
{
    /**
     * @param  array<int, array<string, mixed>>|null  $rows  validated `variants` rows
     * @return list<UpJurusanConsignment> consignment requests created for new variants
     */
    public static function sync(Product $product, ?array $rows, ?string $label, User $seller, ?int $consignmentUpJurusanId = null): array
    {
        $existing = ProductVariant::query()
            ->where('product_id', $product->id)
            ->lockForUpdate()
            ->get()
            ->keyBy('id');
        $rows = array_values($rows ?? []);
        $isConsignment = $product->usesConsignmentStock();

        if ($rows === []) {
            self::deleteVariants($product, $existing->all());

            if ($product->variant_label !== null) {
                $product->update(['variant_label' => null]);
            }

            return [];
        }

        if ($isConsignment && $existing->isEmpty() && $product->upJurusanConsignments()->exists()) {
            throw ValidationException::withMessages([
                'variants' => 'Produk titipan yang sudah dititipkan tanpa varian tidak bisa diubah menjadi produk bervarian. Buat produk titipan baru untuk varian.',
            ]);
        }

        $keptIds = collect($rows)
            ->pluck('id')
            ->filter(fn (mixed $id): bool => $id !== null && $id !== '')
            ->map(fn (mixed $id): int => (int) $id)
            ->all();

        self::deleteVariants(
            $product,
            $existing->reject(fn (ProductVariant $variant): bool => in_array($variant->id, $keptIds, true))->all(),
        );

        $holdsStock = ! $isConsignment && ! $product->isPreOrder();
        $consignments = [];

        foreach ($rows as $index => $row) {
            $id = isset($row['id']) && $row['id'] !== '' ? (int) $row['id'] : null;
            $price = (int) $row['price'];
            $stock = (int) ($row['stock'] ?? 0);
            $attributes = [
                'name' => (string) $row['name'],
                'sku' => $row['sku'] ?? null,
                'price' => $price,
                'position' => $index,
            ];

            if ($id !== null) {
                $variant = $existing->get($id);

                if ($variant === null) {
                    throw ValidationException::withMessages([
                        "variants.{$index}.id" => 'Varian ini sudah tidak ada. Muat ulang halaman lalu coba lagi.',
                    ]);
                }

                if ($isConsignment && $variant->price !== $price && self::hasActiveConsignment($variant)) {
                    throw ValidationException::withMessages([
                        "variants.{$index}.price" => 'Harga varian titipan tidak dapat diubah selama masih ada titipan aktif di UP Jurusan.',
                    ]);
                }

                $variant->update([
                    ...$attributes,
                    'stock' => $holdsStock ? $stock : 0,
                ]);

                continue;
            }

            if ($isConsignment && $stock < 1) {
                throw ValidationException::withMessages([
                    "variants.{$index}.stock" => 'Jumlah titip varian minimal 1.',
                ]);
            }

            $variant = ProductVariant::query()->create([
                ...$attributes,
                'product_id' => $product->id,
                'stock' => $holdsStock ? $stock : 0,
            ]);

            if ($isConsignment) {
                $consignments[] = self::requestConsignment($product, $variant, $stock, $seller, $consignmentUpJurusanId);
            }
        }

        $product->update(['variant_label' => $label]);
        $product->syncFromVariants();

        return $consignments;
    }

    /**
     * @param  array<int, ProductVariant>  $variants
     */
    private static function deleteVariants(Product $product, array $variants): void
    {
        foreach ($variants as $variant) {
            if ($variant->upJurusanConsignments()->exists()) {
                throw ValidationException::withMessages([
                    'variants' => "Varian {$variant->name} tidak dapat dihapus karena memiliki riwayat titipan UP Jurusan.",
                ]);
            }

            // Order history keeps its own snapshot (order_items.variant_name);
            // cart lines of the variant are removed by the foreign key.
            $variant->delete();
        }
    }

    private static function hasActiveConsignment(ProductVariant $variant): bool
    {
        return $variant->upJurusanConsignments()
            ->whereIn('status', [
                UpJurusanConsignmentStatus::Approved->value,
                UpJurusanConsignmentStatus::Received->value,
            ])
            ->exists();
    }

    private static function requestConsignment(Product $product, ProductVariant $variant, int $quantity, User $seller, ?int $upJurusanId): UpJurusanConsignment
    {
        $upJurusanId ??= $product->upJurusanConsignments()->latest('id')->value('up_jurusan_id');

        if ($upJurusanId === null) {
            throw ValidationException::withMessages([
                'up_jurusan_id' => 'UP Jurusan tujuan titipan tidak ditemukan.',
            ]);
        }

        return UpJurusanConsignment::query()->create([
            'seller_id' => $seller->id,
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'up_jurusan_id' => (int) $upJurusanId,
            'requested_quantity' => $quantity,
            'status' => UpJurusanConsignmentStatus::PendingApproval,
        ]);
    }
}
