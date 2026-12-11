<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

/**
 * Photos people upload besides product images: profile photos, store logos,
 * review photos and so on. They live in the private R2 bucket when one is
 * configured, and on the local public disk otherwise.
 */
class UploadedMedia
{
    /** Folders anyone with the link may view. */
    public const PUBLIC_FOLDERS = ['avatars', 'reviews', 'units'];

    /** Folders that are only served through a controller that checks access. */
    public const PRIVATE_FOLDERS = ['chat', 'documents', 'feedback', 'receipts'];

    /** @var list<string> */
    public const IMAGE_RULES = ['image', 'mimes:jpg,jpeg,png,webp', 'max:2048'];

    public static function disk(string $path): string
    {
        if (filled(config('filesystems.disks.r2.bucket'))) {
            return 'r2';
        }

        return in_array(strtok($path, '/'), self::PRIVATE_FOLDERS, true) ? 'local' : 'public';
    }

    public static function store(UploadedFile $file, string $folder): string
    {
        $path = $file->store($folder, self::disk($folder));

        if ($path === false) {
            throw new RuntimeException('The uploaded file could not be stored.');
        }

        return $path;
    }

    public static function delete(?string $path): void
    {
        if (filled($path)) {
            Storage::disk(self::disk($path))->delete($path);
        }
    }

    /**
     * Address of a file in one of the public folders.
     */
    public static function url(?string $path): ?string
    {
        return filled($path) ? route('media.show', ['path' => $path], absolute: false) : null;
    }
}
