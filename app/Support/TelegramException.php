<?php

namespace App\Support;

use RuntimeException;

class TelegramException extends RuntimeException
{
    public function __construct(string $message, public readonly int $retryAfter = 0)
    {
        parent::__construct($message);
    }
}
