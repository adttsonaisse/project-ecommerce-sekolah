<?php

namespace App\Console\Commands;

use App\Support\StoreConsignments;
use Illuminate\Console\Command;

class StoreConsignmentShelfCommand extends Command
{
    protected $signature = 'store-consignments:shelf {task : discount or return to remind sellers, reset to end the day\'s discounts}';

    protected $description = 'Remind sellers about unsold consigned goods, or put their agreed prices back.';

    public function handle(): int
    {
        $task = $this->argument('task');

        $count = match ($task) {
            StoreConsignments::DISCOUNT, StoreConsignments::RETURN => StoreConsignments::remind($task),
            'reset' => StoreConsignments::resetDiscounts(),
            default => null,
        };

        if ($count === null) {
            $this->error('Unknown task.');

            return self::INVALID;
        }

        $this->info("Done: {$count}");

        return self::SUCCESS;
    }
}
