<?php

namespace App\Services;

use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Http\Requests\Seller\StoreProductRequest;
use App\Models\Category;
use App\Models\Product;
use App\Models\UpJurusan;
use App\Models\User;
use App\Support\ProductSlug;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class ProductImportService
{
    /**
     * @return array{created: int, skipped: int, errors: array<int, array{row: int, message: string}>, product_ids: array<int, int>, image_hints: array<int, string>}
     */
    public function importForSeller(UploadedFile $file, User $seller): array
    {
        return $this->import($file, 'seller', $seller, null);
    }

    /**
     * @return array{created: int, skipped: int, errors: array<int, array{row: int, message: string}>, product_ids: array<int, int>, image_hints: array<int, string>}
     */
    public function importForUpJurusan(UploadedFile $file, UpJurusan $upJurusan): array
    {
        return $this->import($file, 'up_jurusan', null, $upJurusan);
    }

    /**
     * What importing this file would do, without saving anything.
     *
     * @return array{created: int, updated: int, errors: list<array{row: int, name: string, message: string}>}
     */
    public function previewForSeller(UploadedFile $file, User $seller): array
    {
        DB::beginTransaction();

        try {
            $result = $this->importForSeller($file, $seller);
        } finally {
            DB::rollBack();
        }

        return [
            'created' => $result['created'],
            'updated' => 0,
            'errors' => ImportRowNames::attach($file, $result['errors'], ['nama_produk', 'nama']),
        ];
    }

    /**
     * @return array{created: int, skipped: int, errors: array<int, array{row: int, message: string}>, product_ids: array<int, int>, image_hints: array<int, string>}
     */
    private function import(UploadedFile $file, string $mode, ?User $seller, ?UpJurusan $upJurusan): array
    {
        $realPath = $file->getRealPath();
        if ($realPath === false) {
            throw ValidationException::withMessages([
                'file' => 'File Excel tidak dapat dibaca.',
            ]);
        }

        try {
            $spreadsheet = IOFactory::load($realPath);
        } catch (\Throwable) {
            throw ValidationException::withMessages([
                'file' => 'File Excel tidak dapat dibaca. Pastikan format file .xlsx atau .xls valid.',
            ]);
        }

        $sheet = $spreadsheet->getSheet(0);
        $headers = $this->parseHeaders($sheet, $mode);
        $categoryMap = $this->buildCategoryMap();

        $highestRow = $sheet->getHighestRow();
        $validRows = [];
        $errors = [];
        /** @var array<string, int> $variantGroups lowercased product name => index in $validRows */
        $variantGroups = [];
        /** @var array<string, true> $failedVariantGroups */
        $failedVariantGroups = [];
        /** @var array<int, list<array{name: string, price: int, stock: int}>> $moreVariants variants from later rows, by index in $validRows */
        $moreVariants = [];

        for ($row = 2; $row <= $highestRow; $row++) {
            $name = $this->readTextCell($sheet, $headers['name'], $row);
            $categoryRaw = $this->readTextCell($sheet, $headers['category'], $row);
            $priceRaw = $this->readTextCell($sheet, $headers['price'], $row);
            $originalPriceRaw = $headers['original_price'] !== null
                ? $this->readTextCell($sheet, $headers['original_price'], $row)
                : '';
            $stockRaw = $headers['stock'] !== null
                ? $this->readTextCell($sheet, $headers['stock'], $row)
                : '';
            $description = $this->readTextCell($sheet, $headers['description'], $row);
            $typeRaw = $headers['type'] !== null
                ? $this->readTextCell($sheet, $headers['type'], $row)
                : '';
            $poDaysRaw = $headers['po_days'] !== null
                ? $this->readTextCell($sheet, $headers['po_days'], $row)
                : '';
            $imageHintRaw = $headers['image_hint'] !== null
                ? $this->readTextCell($sheet, $headers['image_hint'], $row)
                : '';
            $variantName = $headers['variant'] !== null
                ? $this->readTextCell($sheet, $headers['variant'], $row)
                : '';
            $variantLabelRaw = $headers['variant_label'] !== null
                ? $this->readTextCell($sheet, $headers['variant_label'], $row)
                : '';

            if (
                $name === ''
                && $categoryRaw === ''
                && $priceRaw === ''
                && $originalPriceRaw === ''
                && $stockRaw === ''
                && $description === ''
                && $typeRaw === ''
                && $poDaysRaw === ''
                && $imageHintRaw === ''
                && $variantName === ''
            ) {
                continue;
            }

            $groupKey = mb_strtolower($name);

            if ($variantName !== '' && isset($variantGroups[$groupKey])) {
                // Another variant of a product started on an earlier row: only
                // its own name, price and stock are read from this row.
                $groupIndex = $variantGroups[$groupKey];
                $variant = $this->readVariantRow(
                    $sheet,
                    $headers,
                    $row,
                    $validRows[$groupIndex]['fulfillment_type'],
                    [...$validRows[$groupIndex]['variants'], ...($moreVariants[$groupIndex] ?? [])],
                    $variantName,
                );

                if (is_string($variant)) {
                    $errors[] = ['row' => $row, 'message' => $variant];
                } else {
                    $moreVariants[$groupIndex][] = $variant;
                }

                continue;
            }

            if ($variantName !== '' && isset($failedVariantGroups[$groupKey])) {
                $errors[] = [
                    'row' => $row,
                    'message' => "Varian '{$variantName}' dilewati karena baris pertama produk '{$name}' tidak valid.",
                ];

                continue;
            }

            if ($variantName !== '') {
                // Until this row passes, later variant rows of the same
                // product are reported against it instead of re-validated.
                $failedVariantGroups[$groupKey] = true;
            }

            $nameLen = mb_strlen($name);
            if ($name === '' || $nameLen < 3 || $nameLen > 120) {
                $errors[] = [
                    'row' => $row,
                    'message' => 'Nama produk wajib diisi (3–120 karakter).',
                ];

                continue;
            }

            $category = $categoryMap[mb_strtolower($categoryRaw)] ?? null;
            if ($category === null) {
                $errors[] = [
                    'row' => $row,
                    'message' => "Kategori '{$categoryRaw}' tidak ditemukan di daftar kategori.",
                ];

                continue;
            }

            $price = $this->parseWholeNumber($sheet, $headers['price'], $row);
            if ($price === null || $price < 1 || $price > 100_000_000) {
                $errors[] = [
                    'row' => $row,
                    'message' => 'Harga harus berupa angka bulat antara 1 sampai 100.000.000.',
                ];

                continue;
            }

            $originalPrice = null;
            if ($originalPriceRaw !== '' && $headers['original_price'] !== null) {
                $parsedOriginal = $this->parseWholeNumber($sheet, $headers['original_price'], $row);
                if ($parsedOriginal === null || $parsedOriginal <= $price || $parsedOriginal > 100_000_000) {
                    $errors[] = [
                        'row' => $row,
                        'message' => 'Harga coret harus lebih besar dari harga jual (maksimal 100.000.000).',
                    ];

                    continue;
                }
                $originalPrice = $parsedOriginal;
            }

            $descLen = mb_strlen($description);
            if ($description === '' || $descLen < 10 || $descLen > 5000) {
                $errors[] = [
                    'row' => $row,
                    'message' => 'Deskripsi produk wajib diisi (10–5000 karakter).',
                ];

                continue;
            }

            $fulfillmentType = ProductFulfillmentType::ReadyStock;
            $preOrderEstimateDays = null;

            if ($mode === 'seller' && $typeRaw !== '') {
                $resolvedType = $this->parseFulfillmentType($typeRaw);
                if ($resolvedType === null) {
                    $errors[] = [
                        'row' => $row,
                        'message' => "Tipe produk '{$typeRaw}' tidak valid. Gunakan 'ready_stock' atau 'pre_order'.",
                    ];

                    continue;
                }
                $fulfillmentType = $resolvedType;
            }

            $stock = 0;
            if ($fulfillmentType === ProductFulfillmentType::PreOrder) {
                if ($headers['po_days'] === null || $poDaysRaw === '') {
                    $errors[] = [
                        'row' => $row,
                        'message' => 'Produk pre-order wajib mengisi kolom estimasi_po_hari (1–365 hari).',
                    ];

                    continue;
                }

                $parsedPoDays = $this->parseWholeNumber($sheet, $headers['po_days'], $row);
                if ($parsedPoDays === null || $parsedPoDays < 1 || $parsedPoDays > 365) {
                    $errors[] = [
                        'row' => $row,
                        'message' => 'Estimasi pre-order harus berupa angka 1–365 hari.',
                    ];

                    continue;
                }
                $preOrderEstimateDays = $parsedPoDays;
            } else {
                if ($headers['stock'] === null || $stockRaw === '') {
                    $errors[] = [
                        'row' => $row,
                        'message' => 'Stok wajib diisi untuk produk ready stock.',
                    ];

                    continue;
                }

                $parsedStock = $this->parseWholeNumber($sheet, $headers['stock'], $row);
                if ($parsedStock === null || $parsedStock < 0 || $parsedStock > 100_000) {
                    $errors[] = [
                        'row' => $row,
                        'message' => 'Stok harus berupa angka bulat 0–100.000.',
                    ];

                    continue;
                }
                $stock = $parsedStock;
            }

            $imageHint = '';
            if ($imageHintRaw !== '') {
                $basename = trim(pathinfo(str_replace('\\', '/', $imageHintRaw), PATHINFO_BASENAME));
                $imageHint = mb_substr($basename, 0, 255);
            }

            $variants = [];
            $variantLabel = null;

            if ($variantName !== '') {
                if (mb_strlen($variantName) > 60) {
                    $errors[] = [
                        'row' => $row,
                        'message' => 'Nama varian maksimal 60 karakter.',
                    ];

                    continue;
                }

                $variantLabel = $variantLabelRaw !== '' ? mb_substr($variantLabelRaw, 0, 40) : 'Varian';
                $variants[] = ['name' => $variantName, 'price' => $price, 'stock' => $stock];
                unset($failedVariantGroups[$groupKey]);
                $variantGroups[$groupKey] = count($validRows);
            }

            $validRows[] = [
                'name' => $name,
                'category_id' => $category->id,
                'description' => $description,
                'price' => $price,
                'original_price' => $originalPrice,
                'stock' => $stock,
                'fulfillment_type' => $fulfillmentType,
                'pre_order_estimate_days' => $preOrderEstimateDays,
                'image_hint' => $imageHint,
                'variant_label' => $variantLabel,
                'variants' => $variants,
            ];
        }

        /** @var array<int, int> $productIds */
        $productIds = [];
        /** @var array<int, string> $imageHints */
        $imageHints = [];

        if ($validRows !== []) {
            DB::transaction(function () use ($validRows, $moreVariants, $mode, $seller, $upJurusan, &$productIds, &$imageHints): void {
                foreach ($validRows as $index => $rowData) {
                    $variants = [...$rowData['variants'], ...($moreVariants[$index] ?? [])];

                    $product = Product::query()->create([
                        'seller_id' => $mode === 'seller' ? $seller?->id : null,
                        'up_jurusan_id' => $mode === 'up_jurusan' ? $upJurusan?->id : null,
                        'category_id' => $rowData['category_id'],
                        'name' => $rowData['name'],
                        'slug' => ProductSlug::unique($rowData['name']),
                        'description' => $rowData['description'],
                        'price' => $rowData['price'],
                        'original_price' => $rowData['original_price'],
                        'stock' => $rowData['stock'],
                        'sales_method' => $mode === 'up_jurusan'
                            ? ProductSalesMethod::UpJurusan
                            : ProductSalesMethod::SelfManaged,
                        'fulfillment_type' => $rowData['fulfillment_type'],
                        'pre_order_estimate_days' => $rowData['pre_order_estimate_days'],
                        'status' => ProductStatus::Draft,
                        'image' => null,
                        'variant_label' => $rowData['variant_label'],
                    ]);

                    if ($variants !== []) {
                        foreach ($variants as $position => $variant) {
                            $product->variants()->create([...$variant, 'position' => $position]);
                        }

                        $product->syncFromVariants();

                        // The strike-through price only makes sense above the
                        // cheapest variant the catalog shows.
                        if ($product->original_price !== null && $product->original_price <= $product->price) {
                            $product->update(['original_price' => null]);
                        }
                    }

                    $productIds[] = $product->id;
                    if ($rowData['image_hint'] !== '') {
                        $imageHints[$product->id] = $rowData['image_hint'];
                    }
                }
            });
        }

        return [
            'created' => count($productIds),
            'skipped' => count($errors),
            'errors' => $errors,
            'product_ids' => $productIds,
            'image_hints' => $imageHints,
        ];
    }

    /**
     * @return array{name: int, category: int, price: int, original_price: int|null, stock: int|null, description: int, type: int|null, po_days: int|null, image_hint: int|null, variant: int|null, variant_label: int|null}
     */
    private function parseHeaders(Worksheet $sheet, string $mode): array
    {
        $highestColumn = Coordinate::columnIndexFromString($sheet->getHighestColumn());
        /** @var array<string, int> $headers */
        $headers = [];

        for ($col = 1; $col <= $highestColumn; $col++) {
            $raw = $this->readTextCell($sheet, $col, 1);
            $normalized = str_replace([' ', '-'], '_', strtolower(trim($raw)));
            if ($normalized !== '') {
                $headers[$normalized] = $col;
            }
        }

        $nameCol = $headers['nama_produk'] ?? ($headers['nama'] ?? null);
        $categoryCol = $headers['kategori'] ?? null;
        $priceCol = $headers['harga'] ?? null;
        $descriptionCol = $headers['deskripsi'] ?? null;
        $stockCol = $headers['stok'] ?? null;
        $originalPriceCol = $headers['harga_coret'] ?? null;
        $typeCol = $headers['tipe'] ?? null;
        $poDaysCol = $headers['estimasi_po_hari'] ?? null;
        $imageHintCol = $headers['nama_file_foto'] ?? ($headers['foto'] ?? null);
        $variantCol = $headers['varian'] ?? null;
        $variantLabelCol = $headers['opsi_varian'] ?? null;

        if ($nameCol === null || $categoryCol === null || $priceCol === null || $descriptionCol === null) {
            throw ValidationException::withMessages([
                'file' => 'Header kolom Excel tidak sesuai template. Kolom wajib: nama_produk, kategori, harga, deskripsi.',
            ]);
        }

        if ($mode === 'up_jurusan' && $stockCol === null) {
            throw ValidationException::withMessages([
                'file' => 'Header kolom Excel UP Jurusan wajib memiliki kolom stok.',
            ]);
        }

        return [
            'name' => (int) $nameCol,
            'category' => (int) $categoryCol,
            'price' => (int) $priceCol,
            'original_price' => $originalPriceCol !== null ? (int) $originalPriceCol : null,
            'stock' => $stockCol !== null ? (int) $stockCol : null,
            'description' => (int) $descriptionCol,
            'type' => $typeCol !== null ? (int) $typeCol : null,
            'po_days' => $poDaysCol !== null ? (int) $poDaysCol : null,
            'image_hint' => $imageHintCol !== null ? (int) $imageHintCol : null,
            'variant' => $variantCol !== null ? (int) $variantCol : null,
            'variant_label' => $variantLabelCol !== null ? (int) $variantLabelCol : null,
        ];
    }

    /**
     * Read one more variant of a product whose first variant row was already
     * accepted. Returns the variant, or the reason the row is skipped.
     *
     * @param  array{name: int, category: int, price: int, original_price: int|null, stock: int|null, description: int, type: int|null, po_days: int|null, image_hint: int|null, variant: int|null, variant_label: int|null}  $headers
     * @param  list<array{name: string, price: int, stock: int}>  $existing
     * @return array{name: string, price: int, stock: int}|string
     */
    private function readVariantRow(
        Worksheet $sheet,
        array $headers,
        int $row,
        ProductFulfillmentType $fulfillmentType,
        array $existing,
        string $variantName,
    ): array|string {
        if (mb_strlen($variantName) > 60) {
            return 'Nama varian maksimal 60 karakter.';
        }

        if (count($existing) >= StoreProductRequest::MAX_VARIANTS) {
            return 'Satu produk maksimal memiliki '.StoreProductRequest::MAX_VARIANTS.' varian.';
        }

        foreach ($existing as $variant) {
            if (mb_strtolower($variant['name']) === mb_strtolower($variantName)) {
                return "Varian '{$variantName}' sudah ada di baris sebelumnya untuk produk ini.";
            }
        }

        $price = $this->parseWholeNumber($sheet, $headers['price'], $row);
        if ($price === null || $price < 1 || $price > 100_000_000) {
            return 'Harga harus berupa angka bulat antara 1 sampai 100.000.000.';
        }

        $stock = 0;
        if ($fulfillmentType === ProductFulfillmentType::ReadyStock) {
            $parsedStock = $headers['stock'] !== null
                ? $this->parseWholeNumber($sheet, $headers['stock'], $row)
                : null;

            if ($parsedStock === null || $parsedStock < 0 || $parsedStock > 100_000) {
                return 'Stok varian wajib diisi berupa angka bulat 0–100.000.';
            }

            $stock = $parsedStock;
        }

        return ['name' => $variantName, 'price' => $price, 'stock' => $stock];
    }

    /**
     * @return array<string, Category>
     */
    private function buildCategoryMap(): array
    {
        /** @var array<string, Category> $map */
        $map = [];

        foreach (Category::query()->get() as $category) {
            $map[mb_strtolower(trim($category->name))] = $category;
            $map[mb_strtolower(trim($category->slug))] = $category;
        }

        return $map;
    }

    private function parseFulfillmentType(string $raw): ?ProductFulfillmentType
    {
        $normalized = str_replace([' ', '-'], '_', mb_strtolower(trim($raw)));

        return match ($normalized) {
            'ready_stock', 'ready', 'siap_ambil' => ProductFulfillmentType::ReadyStock,
            'pre_order', 'preorder', 'po' => ProductFulfillmentType::PreOrder,
            default => null,
        };
    }

    private function parseWholeNumber(Worksheet $sheet, int $col, int $row): ?int
    {
        $coordinate = Coordinate::stringFromColumnIndex($col).$row;
        if (! $sheet->cellExists($coordinate)) {
            return null;
        }

        $cell = $sheet->getCell($coordinate);
        if ($cell->getDataType() === DataType::TYPE_NUMERIC) {
            $val = $cell->getValue();
            if (is_int($val)) {
                return $val;
            }
            if (is_float($val) && floor($val) === $val) {
                return (int) $val;
            }

            return null;
        }

        $text = trim((string) $cell->getFormattedValue());
        if ($text === '') {
            return null;
        }

        $stripped = preg_replace('/^(?:rp|idr)\s*/i', '', $text) ?? $text;
        $stripped = str_replace(['.', ',', ' '], '', trim($stripped));

        if (preg_match('/^\d+$/', $stripped) !== 1) {
            return null;
        }

        return (int) $stripped;
    }

    private function readTextCell(Worksheet $sheet, int $col, int $row): string
    {
        $coordinate = Coordinate::stringFromColumnIndex($col).$row;
        if (! $sheet->cellExists($coordinate)) {
            return '';
        }

        return trim((string) $sheet->getCell($coordinate)->getFormattedValue());
    }
}
