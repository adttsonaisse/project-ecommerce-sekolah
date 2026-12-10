<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\SellerApplication;
use App\Models\User;
use App\Support\NotificationDispatch;
use App\Support\OpeningHours;
use App\Support\UploadedMedia;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/** Extra papers an admin asks a seller applicant for. */
class SellerApplicationDocumentController extends Controller
{
    /**
     * Admin asks for documents.
     */
    public function request(Request $request, SellerApplication $application): RedirectResponse
    {
        $today = now(OpeningHours::TIMEZONE)->toDateString();
        $validated = $request->validate([
            'items' => ['required', 'array', 'min:1', 'max:6'],
            'items.*' => ['required', 'string', 'max:80', 'distinct'],
            'message' => ['nullable', 'string', 'max:500'],
            'deadline' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:'.$today],
        ], [
            'items.required' => 'Pilih minimal satu dokumen.',
            'deadline.after_or_equal' => 'Tenggat tidak boleh di masa lalu.',
        ]);

        $this->claim($application, function (SellerApplication $claimed) use ($validated): void {
            $claimed->update(['document_request' => [
                'items' => array_values($validated['items']),
                'message' => trim($validated['message'] ?? '') ?: null,
                'deadline' => $validated['deadline'] ?? null,
                'asked_at' => now()->toIso8601String(),
            ]]);
        });

        NotificationDispatch::toUser($application->user_id, 'system', "seller-app-docs:{$application->id}:".now()->getTimestampMs(), [
            'title' => 'Pengajuan tokomu perlu dokumen',
            'description' => 'Unggah: '.implode(', ', $validated['items']).'.',
            'href' => route('seller-application.index', [], false),
        ]);

        return back()->with('success', "Permintaan dokumen dikirim ke {$application->user?->name}.");
    }

    /**
     * Applicant uploads everything that was asked for.
     */
    public function store(Request $request, SellerApplication $application): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless($application->user_id === $user->id, 403);

        $items = $application->document_request['items'] ?? [];

        if ($items === []) {
            throw ValidationException::withMessages(['documents' => 'Tidak ada dokumen yang diminta.']);
        }

        $request->validate([
            'documents' => ['required', 'array:'.implode(',', array_keys($items))],
            ...array_fill_keys(
                array_map(fn (int $index): string => "documents.{$index}", array_keys($items)),
                ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
            ),
        ], [
            'documents.required' => 'Unggah semua dokumen yang diminta.',
            'documents.*.required' => 'Dokumen ini belum diunggah.',
            'documents.*.mimes' => 'Pakai foto (JPG, PNG, WebP) atau PDF.',
            'documents.*.max' => 'Ukuran file maksimal 5 MB.',
        ]);

        $stored = [];

        try {
            foreach ($items as $index => $label) {
                $file = $request->file("documents.{$index}");
                assert($file instanceof UploadedFile);
                $stored[] = ['label' => $label, 'path' => UploadedMedia::store($file, 'documents')];
            }

            $this->claim($application, function (SellerApplication $claimed) use ($items, $stored): void {
                if (($claimed->document_request['items'] ?? null) !== $items) {
                    throw ValidationException::withMessages([
                        'documents' => 'Permintaan dokumennya baru saja berubah. Muat ulang halaman ini.',
                    ]);
                }

                $claimed->update([
                    'document_request' => null,
                    'documents' => [...($claimed->documents ?? []), ...$stored],
                ]);
            });
        } catch (Throwable $exception) {
            array_map(UploadedMedia::delete(...), array_column($stored, 'path'));

            throw $exception;
        }

        NotificationDispatch::toRole('admin', 'system', "admin-seller-app-docs:{$application->id}:".now()->getTimestampMs(), [
            'title' => "Dokumen {$application->store_name} sudah masuk",
            'description' => "{$user->name} mengunggah dokumen yang diminta. Pengajuannya siap ditinjau.",
            'href' => route('admin.seller-applications.index', [], false),
        ]);

        return back()->with('success', 'Dokumen terkirim. Admin akan meninjau pengajuanmu lagi.');
    }

    public function show(Request $request, SellerApplication $application, int $document): Response
    {
        /** @var User $user */
        $user = $request->user();

        abort_unless($user->role === UserRole::Admin || $application->user_id === $user->id, 403);

        $path = $application->documents[$document]['path'] ?? null;

        abort_if($path === null, 404);

        return MediaController::serve($path);
    }

    /**
     * @param  callable(SellerApplication): void  $change
     */
    private function claim(SellerApplication $application, callable $change): void
    {
        DB::transaction(function () use ($application, $change): void {
            $claimed = SellerApplication::query()
                ->whereKey($application->id)
                ->where('status', SellerApplication::PENDING)
                ->lockForUpdate()
                ->first();

            if ($claimed === null) {
                throw ValidationException::withMessages([
                    'application' => 'Pengajuan ini sudah diputuskan atau tidak lagi menunggu review.',
                ]);
            }

            $change($claimed);
        });
    }
}
