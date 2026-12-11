<?php

use App\Support\OpeningHours;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('orders:expire-unpaid')->hourly()->withoutOverlapping();
Schedule::command('orders:detect-stuck')->hourly()->withoutOverlapping();
Schedule::command('feedback:telegram --resend')->hourly()->withoutOverlapping();
Schedule::command('students:expire-graduated')->dailyAt('00:05')->withoutOverlapping();

// Unsold consigned goods, Monday to Saturday in the school's time.
Schedule::command('store-consignments:shelf discount')->timezone(OpeningHours::TIMEZONE)->days([1, 2, 3, 4, 5, 6])->at('13:00')->withoutOverlapping();
Schedule::command('store-consignments:shelf return')->timezone(OpeningHours::TIMEZONE)->days([1, 2, 3, 4, 5, 6])->at('14:00')->withoutOverlapping();
Schedule::command('store-consignments:shelf reset')->timezone(OpeningHours::TIMEZONE)->dailyAt('00:10')->withoutOverlapping();
