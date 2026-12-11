<?php

namespace App\Console\Commands;

use App\Jobs\SendFeedbackToTelegram;
use App\Models\AppFeedback;
use App\Support\Telegram;
use App\Support\TelegramException;
use Illuminate\Console\Command;

class FeedbackTelegramCommand extends Command
{
    /** @var string */
    protected $signature = 'feedback:telegram {--resend : Hanya kirim ulang masukan yang belum sampai}';

    /** @var string */
    protected $description = 'Cek sambungan Telegram untuk kritik dan saran, lalu kirim yang belum sampai';

    public function handle(): int
    {
        if ($this->option('resend')) {
            $this->resend();

            return self::SUCCESS;
        }

        if (blank(config('services.telegram.bot_token'))) {
            $this->error('TELEGRAM_BOT_TOKEN di .env masih kosong. Buat bot lewat @BotFather, lalu isi token-nya.');

            return self::FAILURE;
        }

        try {
            return Telegram::isConfigured() ? $this->test() : $this->findChat();
        } catch (TelegramException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }
    }

    private function findChat(): int
    {
        $chats = Telegram::recentChats();

        if ($chats === []) {
            $this->warn('Belum ada chat. Buka bot kamu di Telegram, tekan Start, lalu jalankan perintah ini lagi.');

            return self::FAILURE;
        }

        $this->info('Salin salah satu baris ini ke .env:');

        foreach ($chats as $id => $name) {
            $this->line("TELEGRAM_CHAT_ID={$id}   ({$name})");
        }

        return self::SUCCESS;
    }

    private function test(): int
    {
        Telegram::send('SmeCart sudah tersambung. Kritik dan saran akan masuk ke sini.');
        $this->info('Pesan percobaan terkirim. Cek Telegram kamu.');
        $this->resend();

        return self::SUCCESS;
    }

    private function resend(): void
    {
        if (! Telegram::isConfigured()) {
            return;
        }

        $waiting = AppFeedback::query()
            ->whereNull('telegram_sent_at')
            ->where('created_at', '<=', now()->subMinutes(10))
            ->pluck('id');

        $waiting->each(fn (int $id) => SendFeedbackToTelegram::dispatch($id));

        if ($waiting->isNotEmpty()) {
            $this->info("{$waiting->count()} masukan yang tertunda sedang dikirim.");
        }
    }
}
