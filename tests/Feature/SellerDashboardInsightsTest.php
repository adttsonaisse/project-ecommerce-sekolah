<?php

use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function paidSellerItem(Product $product, User $buyer, int $subtotal, string $at): void
{
    $order = Order::factory()->for($buyer)->create(['created_at' => $at]);
    OrderItem::factory()->for($order)->for($product)->create([
        'payment_status' => PaymentStatus::Paid->value,
        'subtotal' => $subtotal,
        'created_at' => $at,
    ]);
}

test('seller dashboard insights compare the period with the previous one', function () {
    $this->travelTo('2026-06-21 10:30:00');

    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $returning = User::factory()->create(['role' => UserRole::Buyer]);
    $fresh = User::factory()->create(['role' => UserRole::Buyer]);
    $snacks = Category::factory()->create(['name' => 'Jajanan']);
    $stationery = Category::factory()->create(['name' => 'Alat Tulis']);
    $snack = Product::factory()->for($seller, 'seller')->for($snacks)->approved()->create();
    $pen = Product::factory()->for($seller, 'seller')->for($stationery)->approved()->create();

    // Previous 7-day window.
    paidSellerItem($snack, $returning, 10_000, '2026-06-12 09:00:00');
    // Current 7-day window.
    paidSellerItem($snack, $returning, 15_000, '2026-06-21 09:15:00');
    paidSellerItem($pen, $fresh, 5_000, '2026-06-20 13:00:00');

    $this->actingAs($seller)
        ->get(route('seller.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('dashboard.insights.range', 7)
            ->where('dashboard.insights.kpis.0.key', 'revenue')
            ->where('dashboard.insights.kpis.0.value', 20_000)
            ->where('dashboard.insights.kpis.0.delta', 100)
            ->where('dashboard.insights.kpis.1.value', 2)
            ->where('dashboard.insights.kpis.2.value', 10_000)
            ->where('dashboard.insights.kpis.3.value', 1)
            ->has('dashboard.insights.series.day', 6)
            ->where('dashboard.insights.series.day.1.value', 15_000)
            ->has('dashboard.insights.series.week', 7)
            ->where('dashboard.insights.series.week.6.label', 'Min')
            ->where('dashboard.insights.series.week.6.value', 15_000)
            ->has('dashboard.insights.series.month', 6)
            ->where('dashboard.insights.series.month.5.value', 30_000)
            ->where('dashboard.insights.categories.items.0.name', 'Jajanan')
            ->where('dashboard.insights.categories.items.0.share', 75)
            ->where('dashboard.insights.categories.insight', 'Jajanan naik 50% dari periode lalu')
            ->has('dashboard.recentOrders', 3),
        );
});

test('seller dashboard insights accept a 30 day range', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    $this->actingAs($seller)
        ->get(route('seller.dashboard', ['range' => 30]))
        ->assertInertia(fn (Assert $page) => $page
            ->where('dashboard.insights.range', 30)
            ->where('dashboard.insights.kpis.0.delta', null)
            ->where('dashboard.insights.categories.items', []),
        );

    $this->actingAs($seller)
        ->get(route('seller.dashboard', ['range' => 999]))
        ->assertInertia(fn (Assert $page) => $page->where('dashboard.insights.range', 7));
});
