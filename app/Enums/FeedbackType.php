<?php

namespace App\Enums;

enum FeedbackType: string
{
    case Suggestion = 'suggestion';
    case Criticism = 'criticism';
    case Bug = 'bug';
    case Praise = 'praise';

    public function label(): string
    {
        return match ($this) {
            self::Suggestion => 'Saran',
            self::Criticism => 'Kritik',
            self::Bug => 'Ada yang error',
            self::Praise => 'Pujian',
        };
    }
}
