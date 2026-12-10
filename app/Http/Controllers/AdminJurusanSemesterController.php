<?php

namespace App\Http\Controllers;

use App\Models\UpJurusan;
use App\Models\UpJurusanSemester;
use App\Models\User;
use App\Support\SemesterClosing;
use App\Support\TableDownload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminJurusanSemesterController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $unit = $this->unit($request);

        return response()->json([
            'name' => SemesterClosing::name(),
            'unit' => $unit->name,
            ...SemesterClosing::summary($unit),
        ]);
    }

    public function download(Request $request, ?UpJurusanSemester $semester = null): StreamedResponse
    {
        $unit = $this->unit($request);

        abort_if($semester !== null && $semester->up_jurusan_id !== $unit->id, 403);

        $summary = $semester === null ? SemesterClosing::summary($unit) : $semester->summary;

        return TableDownload::make('ringkasan-semester', 'csv', ['Ringkasan', 'Nilai'], [
            ['Unit', $unit->name],
            ['Semester', $semester === null ? SemesterClosing::name() : $semester->name],
            ['Omzet (Rp)', $summary['revenue']],
            ['Transaksi', $summary['transactions']],
            ['Barang terjual', $summary['items_sold']],
            ['Laporan harian', $summary['reports']],
            ['Titipan yang diakhiri', $summary['agreements']],
            ['Dicairkan ke penjual (Rp)', $summary['unpaid']],
        ]);
    }

    public function close(Request $request): RedirectResponse
    {
        $unit = $this->unit($request);

        $request->validate(['confirm' => ['required', 'in:TUTUP']], ['confirm.*' => 'Ketik TUTUP untuk melanjutkan.']);

        /** @var User $admin */
        $admin = $request->user();
        $semester = SemesterClosing::close($unit, $admin);

        return back()->with('success', "{$semester->name} sudah ditutup. Ringkasannya dikirim ke super admin.");
    }

    private function unit(Request $request): UpJurusan
    {
        return UpJurusan::query()->where('admin_jurusan_id', $request->user()?->id)->firstOrFail();
    }
}
