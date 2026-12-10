<?php

namespace App\Http\Controllers;

use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Models\PicketDuty;
use App\Models\UpJurusan;
use App\Models\User;
use App\Support\ActorLifecycle;
use App\Support\NotificationDispatch;
use App\Support\OpeningHours;
use App\Support\UserSessions;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

/**
 * What a department admin may do to the account of their unit's officer.
 */
class AdminJurusanOfficerController extends Controller
{
    public function update(Request $request, User $officer): RedirectResponse
    {
        $this->authorizeOfficer($request, $officer);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'class_id' => ['nullable', 'integer', 'exists:school_classes,id'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^[0-9+\-\s()]+$/'],
            'access' => ['present', 'array'],
            'access.*' => ['in:'.implode(',', User::PICKET_FEATURES)],
        ], ['phone.regex' => 'Nomor WhatsApp hanya boleh berisi angka.']);

        $officer->forceFill([
            'name' => $validated['name'],
            'class_id' => $validated['class_id'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'picket_access' => array_values(array_unique($validated['access'])),
        ])->save();

        return back()->with('success', 'Akun petugas disimpan.');
    }

    /**
     * Takes the officer off duty and stops them from signing in.
     */
    public function deactivate(Request $request, User $officer): RedirectResponse
    {
        $unit = $this->authorizeOfficer($request, $officer);

        DB::transaction(function () use ($unit, $officer): void {
            ActorLifecycle::assertCanReassignPicket(UpJurusan::query()->lockForUpdate()->findOrFail($unit->id));

            $officer->forceFill(['up_jurusan_id' => null, 'expires_at' => now()])->save();
            PicketDuty::query()->where('user_id', $officer->id)->delete();
        });

        UserSessions::signOut($officer);

        return back()->with('success', "Akun {$officer->name} dinonaktifkan.");
    }

    public function resetPassword(Request $request, User $officer): RedirectResponse
    {
        $this->authorizeOfficer($request, $officer);

        $validated = $request->validate(['method' => ['required', 'in:temporary,link']]);

        if ($validated['method'] === 'link') {
            $status = Password::sendResetLink(['email' => $officer->email]);

            if ($status !== Password::RESET_LINK_SENT) {
                return back()->withErrors([
                    'method' => $status === Password::RESET_THROTTLED
                        ? 'Link baru saja dikirim. Tunggu sebentar sebelum mengirim lagi.'
                        : 'Link tidak bisa dikirim ke email ini.',
                ]);
            }

            UserSessions::signOut($officer);

            return back()->with('success', 'Link atur ulang kata sandi sudah dikirim ke email petugas.');
        }

        // No look-alike characters: this gets read out loud or copied by hand.
        $password = collect(range(1, 10))
            ->map(fn (): string => Str::of('ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789')->substr(random_int(0, 53), 1)->toString())
            ->implode('').random_int(10, 99).'!';

        $officer->forceFill(['password' => $password, 'must_change_password' => true])->save();
        UserSessions::signOut($officer);

        return back()->with('temporary_password', $password);
    }

    public function schedule(Request $request, User $officer): RedirectResponse
    {
        $unit = $this->authorizeOfficer($request, $officer);

        $validated = $request->validate([
            'repeat' => ['required', 'in:week,always'],
            'days' => ['required', 'array', 'size:5'],
            'days.*.weekday' => ['required', 'integer', 'between:1,5', 'distinct'],
            'days.*.starts_at' => ['nullable', 'date_format:H:i', 'required_with:days.*.ends_at'],
            'days.*.ends_at' => ['nullable', 'date_format:H:i', 'required_with:days.*.starts_at', 'after:days.*.starts_at'],
        ], ['days.*.ends_at.after' => 'Jam selesai harus setelah jam mulai.']);

        $monday = Carbon::now(OpeningHours::TIMEZONE)->startOfWeek(Carbon::MONDAY)->toDateString();
        $thisWeek = $validated['repeat'] === 'week';

        DB::transaction(function () use ($officer, $validated, $monday, $thisWeek): void {
            // A repeating schedule also replaces what was set for this week.
            PicketDuty::query()
                ->where('user_id', $officer->id)
                ->when($thisWeek, fn ($query) => $query->whereDate('week_start', $monday))
                ->delete();

            foreach ($validated['days'] as $day) {
                PicketDuty::query()->create([
                    'user_id' => $officer->id,
                    'week_start' => $thisWeek ? $monday : null,
                    'weekday' => (int) $day['weekday'],
                    'starts_at' => $day['starts_at'] ?? null,
                    'ends_at' => $day['ends_at'] ?? null,
                ]);
            }
        });

        NotificationDispatch::toUser($officer->id, NotificationType::System->value, "picket-schedule:{$officer->id}:".now()->timestamp, [
            'title' => 'Jadwal piketmu diubah',
            'description' => ($thisWeek ? 'Jadwal minggu ini' : 'Jadwal mingguan')." di {$unit->name} sudah diperbarui.",
            'href' => route('picket.dashboard', [], false),
        ]);

        return back()->with('success', 'Jadwal piket disimpan.');
    }

    public function sessions(Request $request, User $officer): JsonResponse
    {
        $this->authorizeOfficer($request, $officer);

        return response()->json(['sessions' => UserSessions::list($officer)]);
    }

    public function signOut(Request $request, User $officer): RedirectResponse
    {
        $this->authorizeOfficer($request, $officer);

        UserSessions::signOut($officer);

        return back()->with('success', "{$officer->name} dikeluarkan dari semua perangkat.");
    }

    private function authorizeOfficer(Request $request, User $officer): UpJurusan
    {
        $unit = $officer->upJurusan;

        abort_unless(
            $officer->role === UserRole::PicketOfficer
                && $unit !== null
                && $unit->admin_jurusan_id === $request->user()?->id,
            403,
        );

        return $unit;
    }
}
