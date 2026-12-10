<?php

namespace App\Services;

use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Database\Eloquent\Collection;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProductExportService
{
    /**
     * @param  Collection<int, Product>  $products
     */
    public function buildForSeller(Collection $products): Spreadsheet
    {
        $spreadsheet = new Spreadsheet;
        $headers = [
            'nama_produk',
            'kategori',
            'harga',
            'harga_coret',
            'stok',
            'deskripsi',
            'tipe',
            'estimasi_po_hari',
            'status',
            'slug',
            'dibuat_pada',
        ];

        $rows = array_values($products->map(function (Product $product): array {
            $realStock = $product->getAttribute('real_stock');
            $stock = is_numeric($realStock) ? (int) $realStock : $product->stock;

            return [
                $product->name,
                $product->category->name,
                $product->price,
                $product->original_price,
                $stock,
                $product->description,
                $product->fulfillment_type->value,
                $product->pre_order_estimate_days,
                $product->status->label(),
                $product->slug,
                $product->created_at?->format('Y-m-d H:i') ?? '',
            ];
        })->all());

        $this->writeSheet($spreadsheet, 'Produk Toko', $headers, $rows);

        return $spreadsheet;
    }

    /**
     * @param  Collection<int, Product>  $products
     */
    public function buildForUpJurusan(Collection $products): Spreadsheet
    {
        $spreadsheet = new Spreadsheet;
        $headers = [
            'nama_produk',
            'kategori',
            'harga',
            'harga_coret',
            'stok',
            'deskripsi',
            'status',
            'slug',
            'dibuat_pada',
            'opsi_varian',
            'varian',
        ];

        // One row per variant, in the same shape the import reads back.
        $rows = array_values($products->flatMap(function (Product $product): array {
            $base = fn (int $price, int $stock): array => [
                $product->name,
                $product->category->name,
                $price,
                $product->original_price,
                $stock,
                $product->description,
                $product->status->label(),
                $product->slug,
                $product->created_at?->format('Y-m-d H:i') ?? '',
            ];

            if ($product->variants->isEmpty()) {
                return [[...$base($product->price, $product->stock), '', '']];
            }

            return $product->variants
                ->map(fn (ProductVariant $variant): array => [
                    ...$base($variant->price, $variant->stock),
                    $product->variant_label ?? 'Varian',
                    $variant->name,
                ])
                ->all();
        })->all());

        $this->writeSheet($spreadsheet, 'Produk UP Jurusan', $headers, $rows);

        return $spreadsheet;
    }

    /**
     * @param  Collection<int, Product>  $products
     */
    public function buildForAdmin(Collection $products): Spreadsheet
    {
        $spreadsheet = new Spreadsheet;
        $headers = [
            'nama_produk',
            'kategori',
            'pemilik',
            'tipe_pemilik',
            'harga',
            'harga_coret',
            'stok',
            'terjual',
            'tipe',
            'status',
            'slug',
            'dibuat_pada',
        ];

        $rows = array_values($products->map(function (Product $product): array {
            $realStock = $product->getAttribute('real_stock');
            $stock = is_numeric($realStock) ? (int) $realStock : $product->stock;
            $orderItemsCount = $product->getAttribute('order_items_count');
            $soldCount = is_numeric($orderItemsCount) ? (int) $orderItemsCount : 0;

            $ownerName = $product->seller !== null
                ? $product->seller->name
                : ($product->upJurusan !== null ? $product->upJurusan->name : '-');
            $ownerType = $product->seller !== null ? 'Penjual' : 'UP Jurusan';

            return [
                $product->name,
                $product->category->name,
                $ownerName,
                $ownerType,
                $product->price,
                $product->original_price,
                $stock,
                $soldCount,
                $product->fulfillment_type->label(),
                $product->status->label(),
                $product->slug,
                $product->created_at?->format('Y-m-d H:i') ?? '',
            ];
        })->all());

        $this->writeSheet($spreadsheet, 'Katalog Produk', $headers, $rows);

        return $spreadsheet;
    }

    /**
     * @param  list<string>  $headers
     * @param  list<list<int|float|string|null>>  $rows
     */
    public function buildTable(string $title, array $headers, array $rows): Spreadsheet
    {
        $spreadsheet = new Spreadsheet;
        $this->writeSheet($spreadsheet, $title, $headers, $rows);

        return $spreadsheet;
    }

    public function streamResponse(Spreadsheet $spreadsheet, string $filename): StreamedResponse
    {
        return new StreamedResponse(function () use ($spreadsheet): void {
            $writer = new Xlsx($spreadsheet);
            $writer->save('php://output');
        }, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'max-age=0',
        ]);
    }

    /**
     * @param  list<string>  $headers
     * @param  list<list<int|float|string|null>>  $rows
     */
    private function writeSheet(Spreadsheet $spreadsheet, string $title, array $headers, array $rows): void
    {
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle($title);

        foreach ($headers as $idx => $header) {
            $col = Coordinate::stringFromColumnIndex($idx + 1);
            $sheet->setCellValueExplicit("{$col}1", $header, DataType::TYPE_STRING);
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $lastCol = Coordinate::stringFromColumnIndex(count($headers));
        $sheet->getStyle("A1:{$lastCol}1")->getFont()->setBold(true);

        foreach ($rows as $rowIdx => $rowValues) {
            $rowNumber = $rowIdx + 2;

            foreach ($rowValues as $colIdx => $value) {
                $col = Coordinate::stringFromColumnIndex($colIdx + 1);
                $coordinate = "{$col}{$rowNumber}";

                if (is_int($value) || is_float($value)) {
                    $sheet->setCellValue($coordinate, $value);
                } elseif (is_string($value)) {
                    $sheet->setCellValueExplicit($coordinate, self::sanitizeCellString($value), DataType::TYPE_STRING);
                } else {
                    $sheet->setCellValueExplicit($coordinate, '', DataType::TYPE_STRING);
                }
            }
        }
    }

    public static function sanitizeCellString(string $value): string
    {
        if ($value === '') {
            return '';
        }

        if (in_array($value[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$value;
        }

        return $value;
    }
}
