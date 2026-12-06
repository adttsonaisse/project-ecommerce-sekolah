<?php

namespace App\Console\Commands;

use App\Models\Notification;
use Illuminate\Console\Command;

class NotificationsCleanup extends Command
{
    protected $signature = 'notifications:cleanup-old {--days=90}';

    protected $description = 'Delete old dismissed notifications from archive';

    public function handle(): int
    {
        $days = (int) $this->option('days');

        if ($days < 1) {
            $this->error('Option --days must be at least 1.');

            return self::INVALID;
        }

        $cutoffDate = now()->subDays($days);

        $this->info("Starting cleanup of notifications older than {$days} days...");

        $deleted = Notification::whereNotNull('dismissed_at')
            ->where('dismissed_at', '<', $cutoffDate)
            ->delete();

        $this->info("Deleted {$deleted} old dismissed notifications");

        return Command::SUCCESS;
    }
}
