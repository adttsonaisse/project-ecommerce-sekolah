<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\IOFactory;

/**
 * Adds the name written on each failed import row, so people can find it.
 */
class ImportRowNames
{
    /**
     * @param  array<int, array{row: int, message: string}>  $errors
     * @param  list<string>  $headers  accepted headers of the name column
     * @return list<array{row: int, name: string, message: string}>
     */
    public static function attach(UploadedFile $file, array $errors, array $headers): array
    {
        $path = $file->getRealPath();

        if ($errors === [] || $path === false) {
            return [];
        }

        $sheet = IOFactory::load($path)->getSheet(0);
        $column = null;
        $last = Coordinate::columnIndexFromString($sheet->getHighestColumn());

        for ($index = 1; $index <= $last && $column === null; $index++) {
            $header = str_replace([' ', '-'], '_', strtolower(trim((string) $sheet->getCell([$index, 1])->getFormattedValue())));
            $column = in_array($header, $headers, true) ? $index : null;
        }

        return array_map(fn (array $error): array => [
            'row' => $error['row'],
            'name' => $column === null ? '' : trim((string) $sheet->getCell([$column, $error['row']])->getFormattedValue()),
            'message' => $error['message'],
        ], array_values($errors));
    }
}
