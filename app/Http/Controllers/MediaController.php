<?php

namespace App\Http\Controllers;

use App\Support\UploadedMedia;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class MediaController extends Controller
{
    public function show(string $path): Response
    {
        $folders = implode('|', UploadedMedia::PUBLIC_FOLDERS);

        abort_unless(preg_match('#^(?:'.$folders.')/[A-Za-z0-9._-]+\.(?:jpe?g|png|webp)$#i', $path) === 1, 404);

        return self::serve($path);
    }

    /**
     * Send a stored file. Callers check access first.
     */
    public static function serve(string $path): Response
    {
        $disk = Storage::disk(UploadedMedia::disk($path));

        abort_unless($disk->exists($path), 404);

        if (UploadedMedia::disk($path) === 'r2' && $disk->providesTemporaryUrls()) {
            return redirect()->away($disk->temporaryUrl($path, now()->addMinutes(15)));
        }

        return $disk->response($path, null, [
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=3600',
        ]);
    }
}
