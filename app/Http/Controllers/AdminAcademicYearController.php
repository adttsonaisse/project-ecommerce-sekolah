<?php

namespace App\Http\Controllers;

use App\Support\AcademicYear;
use App\Support\TableDownload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminAcademicYearController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json(AcademicYear::plan());
    }

    public function backup(): StreamedResponse
    {
        return TableDownload::make(
            'backup-siswa',
            'excel',
            ['NIS', 'Nama', 'Kelas', 'Email akun', 'Peran', 'Masa berlaku', 'Lulus pada'],
            AcademicYear::backup(),
        );
    }

    public function reset(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'confirm' => ['required', 'in:RESET'],
            'targets' => ['nullable', 'array'],
            'targets.*' => ['nullable', 'integer'],
        ], ['confirm.*' => 'Ketik RESET untuk melanjutkan.']);

        $result = AcademicYear::reset($validated['targets'] ?? []);

        return to_route('admin.users.index', ['tab' => 'student'])->with(
            'success',
            "Tahun ajaran {$result['to']} dimulai: {$result['promoted']} siswa naik kelas, {$result['graduates']} siswa lulus.",
        );
    }
}
