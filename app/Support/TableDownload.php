<?php

namespace App\Support;

use App\Services\ProductExportService;
use Symfony\Component\HttpFoundation\StreamedResponse;

/** Streams one table of rows to the browser as Excel or CSV. */
class TableDownload
{
    /** The app stores UTC; people read these files in the school's time. */
    public const string TIMEZONE = 'Asia/Jakarta';

    /**
     * @param  list<string>  $headers
     * @param  list<list<int|float|string|null>>  $rows
     */
    public static function make(string $name, string $format, array $headers, array $rows): StreamedResponse
    {
        $filename = $name.'-'.now()->format('Y-m-d').'.'.($format === 'csv' ? 'csv' : 'xlsx');

        if ($format !== 'csv') {
            $service = app(ProductExportService::class);

            return $service->streamResponse($service->buildTable('Data', $headers, $rows), $filename);
        }

        return response()->streamDownload(function () use ($headers, $rows): void {
            $handle = fopen('php://output', 'w');

            if ($handle === false) {
                return;
            }

            // Excel reads the file as UTF-8 only when it starts with a BOM.
            fwrite($handle, "\xEF\xBB\xBF");
            fputcsv($handle, $headers);

            foreach ($rows as $row) {
                fputcsv($handle, array_map(
                    fn (int|float|string|null $value): int|float|string|null => is_string($value)
                        ? ProductExportService::sanitizeCellString($value)
                        : $value,
                    $row,
                ));
            }

            fclose($handle);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
