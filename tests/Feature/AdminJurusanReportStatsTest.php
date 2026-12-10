<?php

use App\Enums\UserRole;
use App\Models\UpJurusan;
use App\Models\UpJurusanDailyReport;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('admin jurusan report counts follow the date, period and owned UPs', function () {
    $this->travelTo('2026-06-25 10:00:00');

    $admin = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $primaryUp = UpJurusan::factory()->create(['admin_jurusan_id' => $admin->id, 'name' => 'UP Utama']);
    $secondUp = UpJurusan::factory()->create(['admin_jurusan_id' => $admin->id, 'name' => 'UP Kedua']);
    $foreignUp = UpJurusan::factory()->create();
    [$firstPicket, $secondPicket] = User::factory()->count(2)->create(['role' => UserRole::PicketOfficer])->all();

    $report = fn (UpJurusan $up, User $picket, string $date, int $sold, int $revenue) => UpJurusanDailyReport::query()->create([
        'up_jurusan_id' => $up->id,
        'user_id' => $picket->id,
        'report_date' => $date,
        'total_sold' => $sold,
        'total_revenue' => $revenue,
        'submitted_at' => "{$date} 14:00:00",
    ]);

    $report($primaryUp, $firstPicket, '2026-06-25', 2, 6_000);
    $report($primaryUp, $secondPicket, '2026-06-25', 4, 12_000);
    $report($secondUp, $firstPicket, '2026-06-25', 1, 3_000);
    $report($primaryUp, $firstPicket, '2026-06-10', 5, 5_000);
    $report($secondUp, $firstPicket, '2026-06-26', 8, 8_000);
    $report($primaryUp, $firstPicket, '2026-05-20', 9, 9_000);
    $report($foreignUp, $firstPicket, '2026-06-25', 99, 990_000);

    $this->actingAs($admin)
        ->get(route('admin-jurusan.reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('summary', ['reports' => 3, 'pickets' => 2, 'items_sold' => 7, 'gross_amount' => 21_000])
            ->where('reports.total', 5)
            ->has('reports.data', 5)
            ->where('reports.data.0.up_jurusan_name', 'UP Kedua')
            ->where('analytics.reports_submitted', 3)
            ->where('adminJurusanHeader.upJurusanName', 'UP Utama')
            ->where('adminJurusanHeader.pendingConsignmentsCount', 0),
        );

    $this->actingAs($admin)
        ->get(route('admin-jurusan.reports.index', ['date' => '2026-06-10']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('summary', ['reports' => 1, 'pickets' => 1, 'items_sold' => 5, 'gross_amount' => 5_000])
            ->where('reports.total', 1)
            ->where('analytics.reports_submitted', 1),
        );

    $this->actingAs($admin)
        ->get(route('admin-jurusan.reports.index', ['period' => 'semester']))
        ->assertInertia(fn (Assert $page) => $page
            ->where('summary.reports', 3)
            ->where('reports.total', 6)
            ->where('analytics.reports_submitted', 4),
        );
});

test('admin jurusan without a UP sees an empty report page', function () {
    $admin = User::factory()->create(['role' => UserRole::AdminJurusan]);

    $this->actingAs($admin)
        ->get(route('admin-jurusan.reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('upJurusanName', null)
            ->where('summary', ['reports' => 0, 'pickets' => 0, 'items_sold' => 0, 'gross_amount' => 0])
            ->where('reports.total', 0)
            ->where('analytics.reports_submitted', 0),
        );
});
