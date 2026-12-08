<?php

namespace App\Services;

use App\Models\Category;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProductTemplateService
{
    public function generate(string $mode): Spreadsheet
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Data Produk');

        $categories = Category::query()
            ->orderBy('name')
            ->get(['name', 'slug']);

        $firstCategory = $categories->first();
        $sampleCategory = $firstCategory !== null ? $firstCategory->name : 'Alat Tulis';

        if ($mode === 'up_jurusan') {
            $headers = [
                'nama_produk',
                'kategori',
                'harga',
                'harga_coret',
                'stok',
                'deskripsi',
                'nama_file_foto',
                'opsi_varian',
                'varian',
            ];
            // A product with variants takes one row per variant under the
            // same nama_produk; later rows only need harga, stok and varian.
            $rows = [
                [
                    'Jasa Print & Jilid Laporan',
                    $sampleCategory,
                    15000,
                    20000,
                    50,
                    'Paket cetak dan jilid rapi dari unit produksi jurusan.',
                    'print-laporan.jpg',
                    '',
                    '',
                ],
                [
                    'Kaos Jurusan',
                    $sampleCategory,
                    75000,
                    '',
                    10,
                    'Kaos jurusan bahan cotton combed 30s, tersedia beberapa ukuran.',
                    'kaos-jurusan.jpg',
                    'Ukuran',
                    'S',
                ],
                ['Kaos Jurusan', '', 80000, '', 8, '', '', '', 'M'],
            ];
        } else {
            $headers = [
                'nama_produk',
                'kategori',
                'harga',
                'harga_coret',
                'stok',
                'deskripsi',
                'tipe',
                'estimasi_po_hari',
                'nama_file_foto',
                'opsi_varian',
                'varian',
            ];
            // A product with variants takes one row per variant under the
            // same nama_produk; later rows only need harga, stok and varian.
            $rows = [
                [
                    'Pulpen Gel Biru',
                    $sampleCategory,
                    5000,
                    6500,
                    30,
                    'Pulpen gel tinta biru halus untuk catatan harian siswa.',
                    'ready_stock',
                    '',
                    'pulpen-gel.jpg',
                    '',
                    '',
                ],
                [
                    'Kaos Praktik Jurusan',
                    $sampleCategory,
                    75000,
                    '',
                    '',
                    'Kaos praktik bahan cotton combed 30s, sistem pre-order.',
                    'pre_order',
                    5,
                    'kaos-praktik.jpg',
                    '',
                    '',
                ],
                [
                    'Hoodie Jurusan',
                    $sampleCategory,
                    140000,
                    '',
                    6,
                    'Hoodie jurusan bahan fleece tebal, tersedia beberapa ukuran.',
                    'ready_stock',
                    '',
                    'hoodie-jurusan.jpg',
                    'Ukuran',
                    'S',
                ],
                ['Hoodie Jurusan', '', 145000, '', 4, '', '', '', '', '', 'M'],
            ];
        }

        foreach ($headers as $idx => $header) {
            $col = Coordinate::stringFromColumnIndex($idx + 1);
            $sheet->setCellValue("{$col}1", $header);
            $sheet->getColumnDimension($col)->setAutoSize(true);
        }

        $lastCol = Coordinate::stringFromColumnIndex(count($headers));
        $sheet->getStyle("A1:{$lastCol}1")->getFont()->setBold(true);

        foreach ($rows as $rowIdx => $rowValues) {
            $rowNumber = $rowIdx + 2;
            foreach ($rowValues as $colIdx => $value) {
                $col = Coordinate::stringFromColumnIndex($colIdx + 1);
                $sheet->setCellValue("{$col}{$rowNumber}", $value);
            }
        }

        $referenceSheet = $spreadsheet->createSheet();
        $referenceSheet->setTitle('Referensi Kategori');
        $referenceSheet->setCellValue('A1', 'nama_kategori');
        $referenceSheet->setCellValue('B1', 'slug');
        $referenceSheet->getStyle('A1:B1')->getFont()->setBold(true);

        $row = 2;
        foreach ($categories as $category) {
            $referenceSheet->setCellValue("A{$row}", $category->name);
            $referenceSheet->setCellValue("B{$row}", $category->slug);
            $row++;
        }

        $referenceSheet->getColumnDimension('A')->setAutoSize(true);
        $referenceSheet->getColumnDimension('B')->setAutoSize(true);

        $spreadsheet->setActiveSheetIndex(0);

        return $spreadsheet;
    }

    public function streamResponse(string $mode): StreamedResponse
    {
        $spreadsheet = $this->generate($mode);
        $filename = $mode === 'up_jurusan'
            ? 'template-import-produk-up-jurusan.xlsx'
            : 'template-import-produk-seller.xlsx';

        return new StreamedResponse(function () use ($spreadsheet): void {
            $writer = new Xlsx($spreadsheet);
            $writer->save('php://output');
        }, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'max-age=0',
        ]);
    }
}
