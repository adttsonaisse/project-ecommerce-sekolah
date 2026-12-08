<?php

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('home page lists the buyer active orders with ready orders first', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Kantin Store']);
    $product = Product::factory()->for($seller, 'seller')->approved()->create();

    $preparing = Order::factory()->for($buyer)->create(['status' => OrderStatus::Open, 'code' => 'SC-1']);
    OrderItem::factory()->for($preparing)->for($product)->create(['status' => OrderItemStatus::InProduction]);

    $ready = Order::factory()->for($buyer)->create(['status' => OrderStatus::Paid, 'code' => 'SC-2']);
    OrderItem::factory()->for($ready)->for($product)->create(['status' => OrderItemStatus::Ready]);

    $done = Order::factory()->for($buyer)->create(['status' => OrderStatus::Completed]);
    OrderItem::factory()->for($done)->for($product)->create(['status' => OrderItemStatus::Completed]);

    $this->actingAs($buyer)
        ->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/index')
            ->where('active_orders.total', 2)
            ->where('active_orders.orders.0.code', 'SC-2')
            ->where('active_orders.orders.0.stage', 'ready')
            ->where('active_orders.orders.0.outlet', 'Kantin Store')
            ->where('active_orders.orders.1.code', 'SC-1')
            ->where('active_orders.orders.1.stage', 'preparing'),
        );
});

test('guests do not receive active orders on the home page', function () {
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/index')
            ->where('active_orders', null),
        );
});
