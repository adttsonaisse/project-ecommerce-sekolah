<?php

namespace App\Support;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

/**
 * The bot that forwards feedback to the developer's Telegram.
 *
 * Its address contains the bot token, so failures are rewritten before they
 * can reach a log or the failed_jobs table.
 */
class Telegram
{
    public static function isConfigured(): bool
    {
        return filled(config('services.telegram.bot_token')) && filled(config('services.telegram.chat_id'));
    }

    /**
     * @throws TelegramException
     */
    public static function send(string $text): void
    {
        self::call('sendMessage', [
            'chat_id' => config('services.telegram.chat_id'),
            'text' => $text,
            'link_preview_options' => ['is_disabled' => true],
        ]);
    }

    /**
     * @throws TelegramException
     */
    public static function sendPhoto(string $contents, string $filename, string $caption): void
    {
        self::call('sendPhoto', [
            'chat_id' => config('services.telegram.chat_id'),
            'caption' => $caption,
        ], fn (PendingRequest $http): PendingRequest => $http->attach('photo', $contents, $filename));
    }

    /**
     * Chats that have written to the bot lately, newest last.
     *
     * @return array<int, string> name by chat id
     *
     * @throws TelegramException
     */
    public static function recentChats(): array
    {
        $chats = [];

        foreach (self::call('getUpdates') as $update) {
            $chat = is_array($update) ? ($update['message']['chat'] ?? null) : null;

            if (is_array($chat) && isset($chat['id'])) {
                $chats[(int) $chat['id']] = (string) ($chat['title'] ?? trim(($chat['first_name'] ?? '').' '.($chat['last_name'] ?? '')));
            }
        }

        return $chats;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @param  (callable(PendingRequest): PendingRequest)|null  $prepare
     * @return array<array-key, mixed>
     *
     * @throws TelegramException
     */
    private static function call(string $method, array $payload = [], ?callable $prepare = null): array
    {
        $http = Http::timeout(20)->connectTimeout(5);

        try {
            $response = ($prepare === null ? $http : $prepare($http))
                ->post('https://api.telegram.org/bot'.config('services.telegram.bot_token')."/{$method}", $payload);
        } catch (ConnectionException) {
            throw new TelegramException('Tidak bisa terhubung ke Telegram.');
        }

        if ($response->json('ok') !== true) {
            throw new TelegramException(
                'Telegram menolak: '.($response->json('description') ?? 'kode '.$response->status()),
                retryAfter: (int) $response->json('parameters.retry_after'),
            );
        }

        return (array) $response->json('result');
    }
}
