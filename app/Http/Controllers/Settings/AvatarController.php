<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\UploadedMedia;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class AvatarController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $request->validate([
            'photo' => ['required', ...UploadedMedia::IMAGE_RULES],
        ], [
            'photo.max' => 'Ukuran foto maksimal 2 MB.',
        ], ['photo' => 'foto']);

        /** @var User $user */
        $user = $request->user();

        $this->replace($user, UploadedMedia::store($request->file('photo'), 'avatars'));

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Foto berhasil disimpan.']);

        return back();
    }

    public function destroy(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $this->replace($user, null);

        Inertia::flash('toast', ['type' => 'success', 'message' => 'Foto dihapus.']);

        return back();
    }

    private function replace(User $user, ?string $path): void
    {
        $old = $user->avatar_path;

        $user->forceFill(['avatar_path' => $path])->save();

        UploadedMedia::delete($old);
    }
}
