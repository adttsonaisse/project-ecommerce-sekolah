<?php

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('seller report summarises paid sales for the chosen period', function () {
    $this->travelTo('2026-06-21 08:30:00');

    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $buyer = User::factory()->create();
    $product = Product::factory()
        ->for($seller, 'seller')
        ->for(Category::factory())
        ->approved()
        ->create();

    $sell = function (string $at, int $subtotal, PaymentStatus $status, PaymentMethod $method) use ($buyer, $product) {
        $order = Order::factory()->create(['user_id' => $buyer->id, 'payment_method' => $method]);
        OrderItem::factory()->create([
            'order_id' => $order->id,
            'product_id' => $product->id,
            'quantity' => 2,
            'subtotal' => $subtotal,
            'payment_status' => $status,
        ])->forceFill(['created_at' => $at])->save();
    };

    $sell('2026-06-21 08:00:00', 10_000, PaymentStatus::Paid, PaymentMethod::Cash);
    $sell('2026-06-10 10:30:00', 30_000, PaymentStatus::Paid, PaymentMethod::Transfer);
    $sell('2026-06-11 10:30:00', 50_000, PaymentStatus::Unpaid, PaymentMethod::Cash);
    $sell('2026-05-15 10:30:00', 20_000, PaymentStatus::Paid, PaymentMethod::Cash);

    $this->actingAs($seller)
        ->get(route('seller.reports.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('seller/reports/index')
            ->where('report.period', 'month')
            ->where('report.kpis.0.value', 40_000)
            ->where('report.kpis.0.delta', 100)
            ->where('report.kpis.1.value', 4)
            ->where('report.kpis.2.value', 2)
            ->where('report.payments.cash_share', 25)
            ->where('report.payments.previous_cash_share', 100)
            ->where('report.slots.items.0.share', 50)
            ->has('report.classes', 1),
        );
});

test('seller report has one bucket per day, month or semester month', function (string $period, int $buckets) {
    $this->travelTo('2026-06-21 08:30:00');
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    $this->actingAs($seller)
        ->get(route('seller.reports.index', ['period' => $period]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('report.period', $period)
            ->has('report.buckets', $buckets),
        );
})->with([
    'week' => ['week', 7],
    'semester' => ['semester', 6],
    'year' => ['year', 12],
]);

test('seller report falls back to the month for an unknown period', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    $this->actingAs($seller)
        ->get(route('seller.reports.index', ['period' => 'decade']))
        ->assertInertia(fn (Assert $page) => $page->where('report.period', 'month'));
});

test('buyers cannot open the seller report', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('seller.reports.index'))
        ->assertForbidden();
});
