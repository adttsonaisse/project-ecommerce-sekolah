<?php

namespace App\Jobs;

use App\Models\AppFeedback;
use App\Support\TableDownload;
use App\Support\Telegram;
use App\Support\TelegramException;
use App\Support\UploadedMedia;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;

class SendFeedbackToTelegram implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    /** @var list<int> */
    public array $backoff = [10, 60, 300, 900];

    public int $uniqueFor = 3600;

    public function __construct(public readonly int $feedbackId) {}

    public function uniqueId(): string
    {
        return (string) $this->feedbackId;
    }

    public function handle(): void
    {
        $feedback = AppFeedback::query()->with(['user.schoolClass', 'user.position'])->find($this->feedbackId);

        if ($feedback === null || $feedback->telegram_sent_at !== null || ! Telegram::isConfigured()) {
            return;
        }

        try {
            Telegram::send(self::text($feedback));
        } catch (TelegramException $exception) {
            // Telegram says how long to wait when many messages come at once.
            if ($exception->retryAfter > 0 && $this->attempts() < $this->tries) {
                $this->release($exception->retryAfter);

                return;
            }

            throw $exception;
        }

        // From here on a retry would send the same message twice.
        $feedback->forceFill(['telegram_sent_at' => now()])->save();

        $this->sendPhoto($feedback);
    }

    public static function text(AppFeedback $feedback): string
    {
        $user = $feedback->user;
        $from = $user === null
            ? 'Tanpa nama ('.$feedback->roleLabel().')'
            : $user->name.' ('.implode(', ', array_filter([
                $feedback->roleLabel(),
                $user->position?->name,
                $user->schoolClass?->name,
            ])).')';

        $place = implode(' · ', array_filter([
            $feedback->page,
            match ($feedback->device) {
                'phone' => 'HP',
                'computer' => 'Komputer',
                default => null,
            },
        ]));

        return implode("\n\n", array_filter([
            implode("\n", array_filter([
                'SmeCart · '.$feedback->typeLabel(),
                $feedback->rating === null
                    ? null
                    : str_repeat('★', $feedback->rating).str_repeat('☆', 5 - $feedback->rating)." ({$feedback->rating}/5)",
            ])),
            $feedback->message,
            implode("\n", array_filter([
                "Dari: {$from}",
                $place === '' ? null : "Halaman: {$place}",
                $feedback->trigger === null ? null : "Setelah: {$feedback->trigger}",
                $feedback->created_at->timezone(TableDownload::TIMEZONE)->format('d/m/Y H.i').' WIB',
            ])),
        ]));
    }

    private function sendPhoto(AppFeedback $feedback): void
    {
        $path = $feedback->photo_path;

        if ($path === null) {
            return;
        }

        $photo = Storage::disk(UploadedMedia::disk($path))->get($path);

        if ($photo === null) {
            return;
        }

        try {
            Telegram::sendPhoto($photo, basename($path), "Foto masukan #{$feedback->id}");
        } catch (TelegramException $exception) {
            report($exception);
        }
    }
}
