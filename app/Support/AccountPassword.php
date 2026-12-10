<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

/** Lets someone in charge help an account that forgot its password. */
class AccountPassword
{
    public static function reset(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate(['method' => ['required', 'in:temporary,link']]);

        if ($validated['method'] === 'link') {
            $status = Password::sendResetLink(['email' => $user->email]);

            if ($status !== Password::RESET_LINK_SENT) {
                return back()->withErrors([
                    'method' => $status === Password::RESET_THROTTLED
                        ? 'Link baru saja dikirim. Tunggu sebentar sebelum mengirim lagi.'
                        : 'Link tidak bisa dikirim ke email ini.',
                ]);
            }

            UserSessions::signOut($user);

            return back()->with('success', "Link atur ulang kata sandi sudah dikirim ke email {$user->name}.");
        }

        // No look-alike characters: this gets read out loud or copied by hand.
        $password = collect(range(1, 10))
            ->map(fn (): string => Str::of('ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789')->substr(random_int(0, 53), 1)->toString())
            ->implode('').random_int(10, 99).'!';

        $user->forceFill(['password' => $password, 'must_change_password' => true])->save();
        UserSessions::signOut($user);

        return back()->with('temporary_password', $password);
    }
}
