<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class SellerStorePauseController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'duration' => ['required', 'in:today,date,manual'],
            'until' => ['required_if:duration,date', 'nullable', 'date_format:Y-m-d', 'after:today'],
            'message' => ['nullable', 'string', 'max:255'],
        ], [
            'until.required_if' => 'Pilih tanggal buka lagi.',
            'until.after' => 'Tanggal buka lagi harus setelah hari ini.',
        ]);

        /** @var User $seller */
        $seller = $request->user();

        $seller->pauseSales(match ($validated['duration']) {
            'today' => Carbon::now('Asia/Jakarta')->endOfDay()->utc(),
            'date' => Carbon::parse($validated['until'], 'Asia/Jakarta')->startOfDay()->utc(),
            default => null,
        }, $validated['message'] ?? null);

        return back()->with('success', 'Toko dijeda. Pembeli belum bisa memesan sampai toko dibuka lagi.');
    }

    public function destroy(Request $request): RedirectResponse
    {
        /** @var User $seller */
        $seller = $request->user();

        $seller->resumeSales();

        return back()->with('success', 'Toko dibuka lagi. Pembeli bisa memesan seperti biasa.');
    }
}
