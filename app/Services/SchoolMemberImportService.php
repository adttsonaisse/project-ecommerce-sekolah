<?php

namespace App\Services;

use App\Models\Position;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Shared\Date as ExcelDate;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class SchoolMemberImportService
{
    /**
     * What importing this file would do, without saving anything.
     *
     * @return array{created: int, updated: int, errors: list<array{row: int, name: string, message: string}>}
     */
    public function preview(UploadedFile $file, Position $position): array
    {
        DB::beginTransaction();

        try {
            $result = $this->import($file, $position);
        } finally {
            DB::rollBack();
        }

        return [
            'created' => $result['created'],
            'updated' => $result['updated'],
            'errors' => ImportRowNames::attach($file, $result['errors'], ['nama_lengkap', 'nama']),
        ];
    }

    /**
     * @return array{created: int, updated: int, skipped: int, errors: array<int, array{row: int, message: string}>}
     */
    public function import(UploadedFile $file, Position $position): array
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
        $isStudent = $position->code === Position::STUDENT;
        $identityLabel = $isStudent ? 'NIS' : 'NIP';

        $headerMap = $this->parseHeaders($sheet, $isStudent);

        $classLookups = $isStudent ? $this->buildClassLookups() : ['byGradeMajor' => [], 'byName' => []];

        $highestRow = $sheet->getHighestRow();
        $validRows = [];
        $errors = [];
        /** @var array<string, int> $seenIdentities */
        $seenIdentities = [];

        for ($row = 2; $row <= $highestRow; $row++) {
            $identityRaw = $this->readIdentityCell($sheet, $headerMap['identity'], $row);
            $nameRaw = $this->readTextCell($sheet, $headerMap['name'], $row);
            $gradeRaw = $isStudent && $headerMap['grade'] !== null
                ? $this->readTextCell($sheet, $headerMap['grade'], $row)
                : '';
            $majorRaw = $isStudent && $headerMap['major'] !== null
                ? $this->readTextCell($sheet, $headerMap['major'], $row)
                : '';

            if ($identityRaw === '' && $nameRaw === '' && $gradeRaw === '' && $majorRaw === '') {
                continue;
            }

            $identityNumber = SchoolMember::normalizeIdentityNumber($identityRaw);

            if ($identityNumber === '' || preg_match('/^[A-Za-z0-9._-]{3,64}$/', $identityNumber) !== 1) {
                $errors[] = [
                    'row' => $row,
                    'message' => "{$identityLabel} wajib diisi (3-64 karakter huruf/angka).",
                ];

                continue;
            }

            if (isset($seenIdentities[$identityNumber])) {
                $firstRow = $seenIdentities[$identityNumber];
                $errors[] = [
                    'row' => $row,
                    'message' => "{$identityLabel} duplikat di dalam file (sudah ada di baris {$firstRow}).",
                ];

                continue;
            }

            $seenIdentities[$identityNumber] = $row;

            $nameLength = mb_strlen($nameRaw);
            if ($nameRaw === '' || $nameLength < 3 || $nameLength > 255) {
                $errors[] = [
                    'row' => $row,
                    'message' => 'Nama lengkap harus diisi (minimal 3 karakter).',
                ];

                continue;
            }

            $classId = null;
            $explicitExpiresAt = null;
            $hasExplicitExpires = false;
            $defaultExpiresAt = null;

            if ($isStudent) {
                $resolvedClass = $this->resolveSchoolClass($gradeRaw, $majorRaw, $classLookups);
                if ($resolvedClass === null) {
                    $errors[] = [
                        'row' => $row,
                        'message' => "Kelas '{$gradeRaw}' / Jurusan '{$majorRaw}' tidak ditemukan di referensi sekolah.",
                    ];

                    continue;
                }

                $classId = $resolvedClass->id;
                $defaultExpiresAt = StudentExpirationService::defaultExpiration();

                if ($headerMap['expires_at'] !== null) {
                    [$parsedDate, $datePresent, $dateValid] = $this->readDateCell($sheet, $headerMap['expires_at'], $row);

                    if (! $dateValid) {
                        $errors[] = [
                            'row' => $row,
                            'message' => 'Format tanggal expired tidak valid (gunakan YYYY-MM-DD).',
                        ];

                        continue;
                    }

                    if ($datePresent) {
                        $hasExplicitExpires = true;
                        $explicitExpiresAt = $parsedDate;
                    }
                }
            }

            $validRows[] = [
                'identity_number' => $identityNumber,
                'name' => $nameRaw,
                'class_id' => $classId,
                'expires_at' => $hasExplicitExpires ? $explicitExpiresAt : $defaultExpiresAt,
                'has_explicit_expires' => $hasExplicitExpires,
            ];
        }

        $created = 0;
        $updated = 0;

        if ($validRows !== []) {
            $now = Carbon::instance(now());

            DB::transaction(function () use ($validRows, $position, $isStudent, $now, &$created, &$updated): void {
                foreach ($validRows as $row) {
                    $existing = SchoolMember::query()
                        ->where('position_id', $position->id)
                        ->where('identity_number', $row['identity_number'])
                        ->first();

                    if ($existing === null) {
                        $member = new SchoolMember([
                            'position_id' => $position->id,
                            'identity_number' => $row['identity_number'],
                            'name' => $row['name'],
                            'class_id' => $row['class_id'],
                        ]);

                        if ($isStudent && $row['expires_at'] !== null) {
                            $member->expires_at = $row['expires_at'];
                            if ($row['expires_at']->lessThanOrEqualTo($now)) {
                                $member->graduated_at = $now;
                            }
                        }

                        $member->save();
                        $created++;

                        continue;
                    }

                    $existing->fill([
                        'name' => $row['name'],
                        'class_id' => $row['class_id'],
                    ]);

                    /** @var array<string, mixed> $userUpdates */
                    $userUpdates = [
                        'name' => $row['name'],
                        'class_id' => $row['class_id'],
                    ];

                    if ($isStudent && $row['has_explicit_expires'] && $row['expires_at'] !== null) {
                        $existing->expires_at = $row['expires_at'];
                        $existing->graduated_at = $row['expires_at']->lessThanOrEqualTo($now)
                            ? ($existing->graduated_at ?? $now)
                            : null;
                        $userUpdates['expires_at'] = $row['expires_at'];
                    }

                    $existing->save();

                    if ($existing->user_id !== null) {
                        User::query()
                            ->whereKey($existing->user_id)
                            ->update($userUpdates);
                    }

                    $updated++;
                }
            });
        }

        return [
            'created' => $created,
            'updated' => $updated,
            'skipped' => count($errors),
            'errors' => $errors,
        ];
    }

    /**
     * @return array{identity: int, name: int, grade: int|null, major: int|null, expires_at: int|null}
     */
    private function parseHeaders(Worksheet $sheet, bool $isStudent): array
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

        $identityCol = $isStudent
            ? ($headers['nis'] ?? null)
            : ($headers['nip'] ?? null);
        $nameCol = $headers['nama_lengkap'] ?? ($headers['nama'] ?? null);
        $gradeCol = $headers['kelas'] ?? null;
        $majorCol = $headers['jurusan'] ?? null;
        $expiresCol = $headers['tanggal_expired']
            ?? $headers['expired_at']
            ?? $headers['expires_at']
            ?? null;

        if ($isStudent && ($identityCol === null || $nameCol === null || $gradeCol === null || $majorCol === null)) {
            throw ValidationException::withMessages([
                'file' => 'Header kolom Excel tidak sesuai template siswa. Kolom wajib: nis, nama_lengkap, kelas, jurusan.',
            ]);
        }

        if (! $isStudent && ($identityCol === null || $nameCol === null)) {
            throw ValidationException::withMessages([
                'file' => 'Header kolom Excel tidak sesuai template guru. Kolom wajib: nip, nama_lengkap.',
            ]);
        }

        return [
            'identity' => (int) $identityCol,
            'name' => (int) $nameCol,
            'grade' => $gradeCol !== null ? (int) $gradeCol : null,
            'major' => $majorCol !== null ? (int) $majorCol : null,
            'expires_at' => $expiresCol !== null ? (int) $expiresCol : null,
        ];
    }

    /**
     * @return array{byGradeMajor: array<string, SchoolClass>, byName: array<string, SchoolClass>}
     */
    private function buildClassLookups(): array
    {
        $byGradeMajor = [];
        $byName = [];

        $classes = SchoolClass::query()->with('major')->orderBy('section')->get();
        foreach ($classes as $schoolClass) {
            $key = $schoolClass->grade_level.'|'.strtoupper(trim($schoolClass->major->code));
            if (! isset($byGradeMajor[$key])) {
                $byGradeMajor[$key] = $schoolClass;
            }

            $nameKey = strtolower(trim($schoolClass->name));
            if (! isset($byName[$nameKey])) {
                $byName[$nameKey] = $schoolClass;
            }
        }

        return [
            'byGradeMajor' => $byGradeMajor,
            'byName' => $byName,
        ];
    }

    /**
     * @param  array{byGradeMajor: array<string, SchoolClass>, byName: array<string, SchoolClass>}  $lookups
     */
    private function resolveSchoolClass(string $gradeRaw, string $majorRaw, array $lookups): ?SchoolClass
    {
        $gradeNameKey = strtolower(trim($gradeRaw));
        if ($gradeNameKey !== '' && isset($lookups['byName'][$gradeNameKey])) {
            return $lookups['byName'][$gradeNameKey];
        }

        $gradeLevel = $this->parseGradeLevel($gradeRaw);
        $majorCode = strtoupper(trim($majorRaw));

        if ($gradeLevel !== null && $majorCode !== '') {
            $key = "{$gradeLevel}|{$majorCode}";
            if (isset($lookups['byGradeMajor'][$key])) {
                return $lookups['byGradeMajor'][$key];
            }
        }

        return null;
    }

    private function parseGradeLevel(string $raw): ?int
    {
        $normalized = strtolower(trim($raw));
        $normalized = preg_replace('/^kelas\s+/', '', $normalized) ?? $normalized;
        $normalized = trim($normalized);

        return match ($normalized) {
            '10', 'x' => 10,
            '11', 'xi' => 11,
            '12', 'xii' => 12,
            default => null,
        };
    }

    private function readIdentityCell(Worksheet $sheet, int $col, int $row): string
    {
        $coordinate = Coordinate::stringFromColumnIndex($col).$row;
        if (! $sheet->cellExists($coordinate)) {
            return '';
        }

        $cell = $sheet->getCell($coordinate);
        if ($cell->getDataType() === DataType::TYPE_NUMERIC) {
            $value = $cell->getValue();
            if (is_int($value) || is_float($value) || is_numeric($value)) {
                return sprintf('%.0f', (float) $value);
            }
        }

        $formatted = $cell->getFormattedValue();

        return trim((string) $formatted);
    }

    private function readTextCell(Worksheet $sheet, int $col, int $row): string
    {
        $coordinate = Coordinate::stringFromColumnIndex($col).$row;
        if (! $sheet->cellExists($coordinate)) {
            return '';
        }

        return trim((string) $sheet->getCell($coordinate)->getFormattedValue());
    }

    /**
     * @return array{0: Carbon|null, 1: bool, 2: bool}
     */
    private function readDateCell(Worksheet $sheet, int $col, int $row): array
    {
        $coordinate = Coordinate::stringFromColumnIndex($col).$row;
        if (! $sheet->cellExists($coordinate)) {
            return [null, false, true];
        }

        $cell = $sheet->getCell($coordinate);
        $rawValue = $cell->getValue();

        if ($rawValue === null || trim((string) $rawValue) === '') {
            return [null, false, true];
        }

        if (is_numeric($rawValue) && $cell->getDataType() === DataType::TYPE_NUMERIC) {
            try {
                $dt = ExcelDate::excelToDateTimeObject((float) $rawValue);

                return [Carbon::instance($dt)->endOfDay(), true, true];
            } catch (\Throwable) {
                return [null, true, false];
            }
        }

        $text = trim((string) $cell->getFormattedValue());
        if ($text === '') {
            return [null, false, true];
        }

        foreach (['Y-m-d', 'd/m/Y', 'd-m-Y', 'Y/m/d'] as $format) {
            try {
                $parsed = Carbon::createFromFormat($format, $text);
                if ($parsed !== null) {
                    return [$parsed->endOfDay(), true, true];
                }
            } catch (\Throwable) {
                // Try next format
            }
        }

        return [null, true, false];
    }
}
