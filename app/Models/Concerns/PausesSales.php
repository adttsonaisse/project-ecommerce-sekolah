<?php

namespace App\Models\Concerns;

use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;

/**
 * @property Carbon|null $sales_paused_at
 * @property Carbon|null $sales_paused_until
 * @property string|null $sales_pause_message
 */
trait PausesSales
{
    public function initializePausesSales(): void
    {
        $this->mergeCasts([
            'sales_paused_at' => 'datetime',
            'sales_paused_until' => 'datetime',
        ]);
    }

    public function isSalesPaused(): bool
    {
        return $this->sales_paused_at !== null
            && ($this->sales_paused_until === null || $this->sales_paused_until->isFuture());
    }

    public function pauseSales(?CarbonInterface $until, ?string $message): void
    {
        $this->forceFill([
            'sales_paused_at' => now(),
            'sales_paused_until' => $until,
            'sales_pause_message' => $message,
        ])->save();
    }

    public function resumeSales(): void
    {
        $this->forceFill([
            'sales_paused_at' => null,
            'sales_paused_until' => null,
            'sales_pause_message' => null,
        ])->save();
    }

    /**
     * @return array{until: string|null, message: string|null}|null
     */
    public function salesPausePayload(): ?array
    {
        return $this->isSalesPaused() ? [
            'until' => $this->sales_paused_until?->toIso8601String(),
            'message' => $this->sales_pause_message,
        ] : null;
    }
}
