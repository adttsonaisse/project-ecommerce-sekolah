<?php

namespace App\Services;

use App\Models\Position;
use App\Models\SchoolClass;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SchoolMemberTemplateService
{
    public function generate(string $positionCode): Spreadsheet
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();

        if ($positionCode === Position::TEACHER) {
            $sheet->setTitle('Data Guru');
            $sheet->setCellValue('A1', 'nip');
            $sheet->setCellValue('B1', 'nama_lengkap');
            $sheet->getStyle('A1:B1')->getFont()->setBold(true);
            $sheet->getStyle('A:A')->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_TEXT);

            $sheet->setCellValueExplicit('A2', '198501012010011001', DataType::TYPE_STRING);
            $sheet->setCellValue('B2', 'Ahmad Fauzi, S.Pd.');

            $sheet->getColumnDimension('A')->setWidth(24);
            $sheet->getColumnDimension('B')->setWidth(34);

            return $spreadsheet;
        }

        $sheet->setTitle('Data Siswa');
        $sheet->setCellValue('A1', 'nis');
        $sheet->setCellValue('B1', 'nama_lengkap');
        $sheet->setCellValue('C1', 'kelas');
        $sheet->setCellValue('D1', 'jurusan');
        $sheet->setCellValue('E1', 'tanggal_expired');
        $sheet->getStyle('A1:E1')->getFont()->setBold(true);
        $sheet->getStyle('A:A')->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_TEXT);
        $sheet->getStyle('E:E')->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_TEXT);

        /** @var SchoolClass|null $sampleClass */
        $sampleClass = SchoolClass::query()
            ->with('major')
            ->orderBy('grade_level')
            ->orderBy('name')
            ->first();

        $sampleGrade = $sampleClass !== null ? $this->gradeLabel($sampleClass->grade_level) : 'XI';
        $sampleMajor = $sampleClass !== null ? $sampleClass->major->code : 'RPL';
        $sampleExpiresAt = StudentExpirationService::defaultExpirationForGrade(
            $sampleClass !== null ? $sampleClass->grade_level : 11,
        )->format('Y-m-d');

        $sheet->setCellValueExplicit('A2', '10240001', DataType::TYPE_STRING);
        $sheet->setCellValue('B2', 'Budi Santoso');
        $sheet->setCellValue('C2', $sampleGrade);
        $sheet->setCellValue('D2', $sampleMajor);
        $sheet->setCellValueExplicit('E2', $sampleExpiresAt, DataType::TYPE_STRING);

        $sheet->getColumnDimension('A')->setWidth(20);
        $sheet->getColumnDimension('B')->setWidth(32);
        $sheet->getColumnDimension('C')->setWidth(12);
        $sheet->getColumnDimension('D')->setWidth(16);
        $sheet->getColumnDimension('E')->setWidth(18);

        $referenceSheet = $spreadsheet->createSheet();
        $referenceSheet->setTitle('Referensi Kelas');
        $referenceSheet->setCellValue('A1', 'kelas');
        $referenceSheet->setCellValue('B1', 'jurusan');
        $referenceSheet->setCellValue('C1', 'nama_jurusan');
        $referenceSheet->setCellValue('D1', 'nama_kelas');
        $referenceSheet->getStyle('A1:D1')->getFont()->setBold(true);

        $classes = SchoolClass::query()
            ->with('major')
            ->orderBy('grade_level')
            ->orderBy('name')
            ->get();

        $row = 2;
        foreach ($classes as $schoolClass) {
            $referenceSheet->setCellValue("A{$row}", $this->gradeLabel($schoolClass->grade_level));
            $referenceSheet->setCellValue("B{$row}", $schoolClass->major->code);
            $referenceSheet->setCellValue("C{$row}", $schoolClass->major->name);
            $referenceSheet->setCellValue("D{$row}", $schoolClass->name);
            $row++;
        }

        $referenceSheet->getColumnDimension('A')->setWidth(12);
        $referenceSheet->getColumnDimension('B')->setWidth(14);
        $referenceSheet->getColumnDimension('C')->setWidth(40);
        $referenceSheet->getColumnDimension('D')->setWidth(20);

        $spreadsheet->setActiveSheetIndex(0);

        return $spreadsheet;
    }

    public function streamResponse(string $positionCode): StreamedResponse
    {
        $spreadsheet = $this->generate($positionCode);
        $filename = $positionCode === Position::TEACHER
            ? 'template-import-guru.xlsx'
            : 'template-import-siswa.xlsx';

        return new StreamedResponse(function () use ($spreadsheet): void {
            $writer = new Xlsx($spreadsheet);
            $writer->save('php://output');
        }, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'max-age=0',
        ]);
    }

    private function gradeLabel(int $gradeLevel): string
    {
        return match ($gradeLevel) {
            10 => 'X',
            11 => 'XI',
            12 => 'XII',
            default => (string) $gradeLevel,
        };
    }
}
