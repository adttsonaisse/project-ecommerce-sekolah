<?php

namespace App\Http\Controllers;

use App\Models\NotificationPreference;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class NotificationPreferencesController extends Controller
{
    /**
     * Display notification preferences page.
     */
    public function index(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $preferences = NotificationPreference::where('user_id', $user->id)
            ->get()
            ->keyBy('type');

        // Fill in missing types with defaults.
        // In-app only (MVP): tidak ada sistem email notifikasi, jadi
        // email_enabled selalu false dan tidak diekspos sebagai opsi.
        // 'promotion' sengaja tidak didaftarkan: tidak ada listener yang
        // mengirim type itu (enum case dipertahankan untuk kompatibilitas DB).
        foreach (NotificationPreference::TYPES as $type) {
            if (! $preferences->has($type)) {
                $preferences[$type] = new NotificationPreference([
                    'type' => $type,
                    'in_app_enabled' => true,
                    'email_enabled' => false,
                ]);
            }
        }

        return Inertia::render('Notifications/Preferences', [
            'preferences' => $preferences->toArray(),
        ]);
    }

    /**
     * Update notification preferences (in-app only; email tidak didukung MVP).
     */
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'preferences' => ['required', 'array', 'max:10'],
            'preferences.*' => ['required', 'array'],
            'preferences.*.in_app_enabled' => ['required', 'boolean'],
        ]);

        /** @var User $user */
        $user = $request->user();

        /** @var array<string, array<string, bool>> $preferences */
        $preferences = $validated['preferences'];

        $invalidKeys = array_diff(array_keys($preferences), NotificationPreference::TYPES);
        if ($invalidKeys !== []) {
            throw ValidationException::withMessages([
                'preferences' => 'Tipe notifikasi tidak valid.',
            ]);
        }

        // The table is keyed by (user_id, type) with no id column, so an
        // upsert is the only safe write: updateOrCreate() updates by id and
        // fails once a preference row already exists.
        $now = now();
        NotificationPreference::query()->upsert(
            collect($preferences)->map(fn (array $prefData, string $type) => [
                'user_id' => $user->id,
                'type' => $type,
                'in_app_enabled' => (bool) ($prefData['in_app_enabled'] ?? true),
                // Kolom email_enabled dipertahankan di schema (non-destruktif)
                // tapi selalu false: tidak ada pengiriman email notifikasi.
                'email_enabled' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ])->values()->all(),
            ['user_id', 'type'],
            ['in_app_enabled', 'email_enabled', 'updated_at'],
        );

        return back()->with('toast', ['message' => 'Pengaturan notifikasi disimpan']);
    }
}
