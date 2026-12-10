<?php

namespace App\Http\Controllers;

use App\Models\UpJurusan;
use App\Models\User;
use App\Support\OpeningHours;
use App\Support\UploadedMedia;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

class AdminJurusanUnitController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $unit = $this->unit($request);
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['nullable', 'string', 'max:60'],
            'location' => ['nullable', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:1000'],
            'allows_pre_orders' => ['required', 'boolean'],
            'accepts_consignment' => ['required', 'boolean'],
            'photo' => ['nullable', ...UploadedMedia::IMAGE_RULES],
        ]);
        unset($validated['photo']);

        $photo = $request->file('photo');
        $oldPhoto = $unit->photo_path;

        if ($photo instanceof UploadedFile) {
            $validated['photo_path'] = UploadedMedia::store($photo, 'units');
        }

        $unit->forceFill($validated)->save();

        if (isset($validated['photo_path'])) {
            UploadedMedia::delete($oldPhoto);
        }

        return back()->with('success', 'Data unit disimpan.');
    }

    public function hours(Request $request): RedirectResponse
    {
        $unit = $this->unit($request);
        $rules = ['pre_order_cutoff' => ['nullable', 'date_format:H:i']];

        foreach (OpeningHours::DAYS as $day) {
            $rules["hours.{$day}"] = ['present', 'nullable', 'array'];
            $rules["hours.{$day}.open"] = ["required_with:hours.{$day}", 'date_format:H:i'];
            $rules["hours.{$day}.close"] = ["required_with:hours.{$day}", 'date_format:H:i', "after:hours.{$day}.open"];
        }

        $validated = $request->validate($rules, [
            'hours.*.close.after' => 'Jam tutup harus setelah jam buka.',
            'hours.*.open.date_format' => 'Isi jam buka.',
            'hours.*.close.date_format' => 'Isi jam tutup.',
            'hours.*.open.required_with' => 'Isi jam buka.',
            'hours.*.close.required_with' => 'Isi jam tutup.',
        ]);

        if (array_filter($validated['hours']) === []) {
            throw ValidationException::withMessages([
                'hours' => 'Pilih minimal satu hari buka. Untuk tutup sementara, jeda pesanan saja.',
            ]);
        }

        $unit->forceFill([
            'opening_hours' => $validated['hours'],
            'pre_order_cutoff' => $validated['pre_order_cutoff'] ?? null,
        ])->save();

        return back()->with('success', 'Jam buka disimpan.');
    }

    public function pause(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'duration' => ['required', 'in:30m,today,manual'],
            'message' => ['nullable', 'string', 'max:255'],
        ]);

        $this->unit($request)->pauseSales(match ($validated['duration']) {
            '30m' => now()->addMinutes(30),
            'today' => Carbon::now(OpeningHours::TIMEZONE)->endOfDay()->utc(),
            default => null,
        }, $validated['message'] ?? null);

        return back()->with('success', 'Pesanan online dijeda.');
    }

    public function resume(Request $request): RedirectResponse
    {
        $this->unit($request)->resumeSales();

        return back()->with('success', 'Pesanan online dibuka lagi.');
    }

    private function unit(Request $request): UpJurusan
    {
        /** @var User $admin */
        $admin = $request->user();

        return UpJurusan::query()->where('admin_jurusan_id', $admin->id)->firstOrFail();
    }
}
