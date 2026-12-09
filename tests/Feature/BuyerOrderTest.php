<?php

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('buyer can list their own orders', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $otherBuyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create(['name' => 'Pulpen Biru']);
    $order = Order::factory()->for($buyer)->create([
        'status' => OrderStatus::Open,
        'total_price' => 20_000,
    ]);
    OrderItem::factory()->for($order)->for($product)->create([
        'product_name' => 'Pulpen Biru',
        'quantity' => 2,
        'subtotal' => 20_000,
        'status' => OrderItemStatus::Pending,
    ]);
    Order::factory()->for($otherBuyer)->create(['total_price' => 99_000]);

    $this->actingAs($buyer)
        ->get(route('orders.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('orders/index')
            ->has('orders.data', 1)
            ->where('orders.data.0.id', $order->id)
            ->where('orders.data.0.items.0.product_name', 'Pulpen Biru')
            ->where('orders.data.0.total_price', 20_000),
        );
});

test('buyer can view their order detail', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create(['name' => 'Buku Tulis']);
    $order = Order::factory()->for($buyer)->create(['total_price' => 12_000]);
    OrderItem::factory()->for($order)->for($product)->create([
        'product_name' => 'Buku Tulis',
        'price' => 6_000,
        'quantity' => 2,
        'subtotal' => 12_000,
    ]);

    $this->actingAs($buyer)
        ->get(route('orders.show', $order))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('orders/show')
            ->where('order.id', $order->id)
            ->where('order.status.code', OrderStatus::Open->value)
            ->where('order.status.label', OrderStatus::Open->label())
            ->where('order.total_price', 12_000)
            ->where('order.created_at', $order->created_at->toIso8601String())
            ->where('order.items.0.product_name', 'Buku Tulis')
            ->where('order.items.0.price', 6_000)
            ->where('order.items.0.quantity', 2)
            ->where('order.items.0.subtotal', 12_000)
            ->where('order.items.0.seller.name', $seller->name),
        );
});

test('buyer order summary status uses multi-owner settlement projection', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create();
    $order = Order::factory()->for($buyer)->create([
        'status' => OrderStatus::Open,
    ]);

    OrderItem::factory()->for($order)->for($product)->create([
        'status' => OrderItemStatus::Packed,
        'payment_status' => PaymentStatus::Unpaid,
    ]);

    $this->actingAs($buyer)
        ->get(route('orders.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('orders.data.0.status.code', OrderStatus::Open->value)
            ->where('orders.data.0.status.label', OrderStatus::Open->label()),
        );
});

test('buyer can complete sent order items after receiving the order', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create();
    $order = Order::factory()->for($buyer)->create([
        'status' => OrderStatus::Open,
    ]);
    $orderItem = OrderItem::factory()->for($order)->for($product)->create([
        'status' => OrderItemStatus::Sent,
        'payment_status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($buyer)
        ->from(route('orders.show', $order))
        ->post(route('orders.complete', $order))
        ->assertRedirect(route('orders.show', $order))
        ->assertSessionHas('success');

    expect($orderItem->fresh()->status)->toBe(OrderItemStatus::Completed);
    expect($order->fresh()->status)->toBe(OrderStatus::Completed);
    expect($order->fresh()->items->every(fn ($item) => $item->status === OrderItemStatus::Completed))->toBeTrue();
});

test('buyer cannot complete sent items when payment is unpaid', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create();
    $order = Order::factory()->for($buyer)->create([
        'status' => OrderStatus::Open,
    ]);
    $orderItem = OrderItem::factory()->for($order)->for($product)->create([
        'status' => OrderItemStatus::Sent,
        'payment_status' => PaymentStatus::Unpaid,
    ]);

    $this->actingAs($buyer)
        ->from(route('orders.show', $order))
        ->post(route('orders.complete', $order))
        ->assertRedirect(route('orders.show', $order))
        ->assertSessionHasErrors('order');

    expect($orderItem->fresh()->status)->toBe(OrderItemStatus::Sent);
});

test('buyer can view an empty order list', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);

    $this->actingAs($buyer)
        ->get(route('orders.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('orders/index')
            ->has('orders.data', 0)
            ->where('orders.total', 0),
        );
});

test('buyer cannot view another buyers order detail', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $otherBuyer = User::factory()->create(['role' => UserRole::Buyer]);
    $order = Order::factory()->for($otherBuyer)->create();

    $this->actingAs($buyer)
        ->get(route('orders.show', $order))
        ->assertNotFound();
});

test('guest is redirected from buyer orders', function () {
    $order = Order::factory()->create();

    $this->get(route('orders.index'))->assertRedirect(route('login'));
    $this->get(route('orders.show', $order))->assertRedirect(route('login'));
});

test('non buyer users cannot access buyer orders', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $order = Order::factory()->create();

    $this->actingAs($user);

    $this->get(route('orders.index'))->assertForbidden();
    $this->get(route('orders.show', $order))->assertForbidden();
})->with([
    UserRole::Admin,
    UserRole::PicketOfficer,
]);

test('buyer complete touches item status changed timestamp', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create();
    $order = Order::factory()->for($buyer)->create([
        'status' => OrderStatus::Open,
    ]);
    $old = now()->subDay();
    $orderItem = OrderItem::factory()->for($order)->for($product)->create([
        'status' => OrderItemStatus::Sent,
        'payment_status' => PaymentStatus::Paid,
        'status_changed_at' => $old,
    ]);

    $this->actingAs($buyer)
        ->from(route('orders.show', $order))
        ->post(route('orders.complete', $order))
        ->assertRedirect(route('orders.show', $order))
        ->assertSessionHas('success');

    expect($orderItem->fresh()->status)->toBe(OrderItemStatus::Completed)
        ->and($orderItem->fresh()->status_changed_at->greaterThan($old))->toBeTrue();
});

test('buyer orders index includes semester summary, product image, and chat seller targets', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Kantin Store']);
    $product = Product::factory()->for($seller, 'seller')->approved()->create([
        'name' => 'Kopi Susu',
        'image' => 'products/kopi.jpg',
    ]);

    $completed = Order::factory()->for($buyer)->create([
        'status' => OrderStatus::Completed,
        'total_price' => 28_000,
    ]);
    OrderItem::factory()->for($completed)->for($product)->create([
        'product_name' => 'Kopi Susu',
        'quantity' => 2,
        'subtotal' => 28_000,
        'status' => OrderItemStatus::Completed,
    ]);

    $active = Order::factory()->for($buyer)->create([
        'status' => OrderStatus::Open,
        'total_price' => 14_000,
    ]);
    OrderItem::factory()->for($active)->for($product)->create([
        'product_name' => 'Kopi Susu',
        'quantity' => 1,
        'subtotal' => 14_000,
        'status' => OrderItemStatus::Pending,
    ]);

    $this->actingAs($buyer)
        ->get(route('orders.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('orders/index')
            ->where('summary.active_count', 1)
            ->where('summary.completed_count', 1)
            ->where('summary.history_count', 1)
            ->where('summary.completed_this_semester', 1)
            ->where('summary.spent_this_semester', 28_000)
            ->where('summary.favourite_store', 'Kantin Store')
            ->where('summary.estimated_minutes_saved', 15)
            ->where('orders.data.0.items.0.product_image', 'products/kopi.jpg')
            ->where('orders.data.0.chat_sellers.0.seller_id', $seller->id),
        );
});

test('buyer can reorder available items from a previous order into their cart', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create([
        'name' => 'Roti Bakar',
        'stock' => 10,
    ]);
    $order = Order::factory()->for($buyer)->create([
        'status' => OrderStatus::Completed,
        'total_price' => 20_000,
    ]);
    OrderItem::factory()->for($order)->for($product)->create([
        'product_name' => 'Roti Bakar',
        'quantity' => 2,
        'subtotal' => 20_000,
        'status' => OrderItemStatus::Completed,
    ]);

    $this->actingAs($buyer)
        ->post(route('orders.reorder', $order))
        ->assertRedirect(route('cart.index'))
        ->assertSessionHas('success');

    $cartItem = CartItem::query()
        ->where('user_id', $buyer->id)
        ->where('product_id', $product->id)
        ->first();

    expect($cartItem)->not->toBeNull()
        ->and($cartItem->quantity)->toBe(2);
});

test('buyer cannot reorder another buyers order', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $otherBuyer = User::factory()->create(['role' => UserRole::Buyer]);
    $order = Order::factory()->for($otherBuyer)->create();

    $this->actingAs($buyer)
        ->post(route('orders.reorder', $order))
        ->assertNotFound();
});
