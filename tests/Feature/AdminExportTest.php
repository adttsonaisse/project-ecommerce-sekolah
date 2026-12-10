<?php

use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\SchoolMember;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->admin = User::factory()->create(['role' => UserRole::Admin]);
});

/** One order holding a single item in the given state. */
function adminExportOrder(string $code, OrderItemStatus $status, PaymentStatus $payment, array $order = []): Order
{
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => "Toko {$code}"]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create(['name' => "Barang {$code}"]);
    $model = Order::factory()->create(['code' => $code, 'total_price' => 5000, ...$order]);

    OrderItem::factory()->create([
        'order_id' => $model->id,
        'product_id' => $product->id,
        'product_name' => $product->name,
        'quantity' => 1,
        'subtotal' => 5000,
        'status' => $status,
        'payment_status' => $payment,
    ]);

    return $model;
}

test('order export keeps only the chosen statuses and period', function () {
    adminExportOrder('TRX-A', OrderItemStatus::Completed, PaymentStatus::Paid);
    adminExportOrder('TRX-B', OrderItemStatus::Pending, PaymentStatus::Unpaid);
    adminExportOrder('TRX-C', OrderItemStatus::Completed, PaymentStatus::Paid, ['created_at' => now()->subMonths(3)]);

    $csv = $this->actingAs($this->admin)
        ->get(route('admin.orders.export', ['period' => 'month', 'statuses' => ['completed'], 'format' => 'csv']))
        ->assertOk()
        ->streamedContent();

    expect($csv)->toContain('TRX-A')->not->toContain('TRX-B')->not->toContain('TRX-C');

    $items = $this->actingAs($this->admin)
        ->get(route('admin.orders.export', ['period' => 'all', 'rows' => 'item', 'format' => 'csv']))
        ->streamedContent();

    expect($items)->toContain('Barang TRX-B')->toContain('Toko TRX-C');
});

test('order export writes times in school time', function () {
    $this->travelTo('2026-12-10 20:30:00');
    adminExportOrder('TRX-A', OrderItemStatus::Pending, PaymentStatus::Unpaid);

    $csv = $this->actingAs($this->admin)
        ->get(route('admin.orders.export', ['period' => 'today', 'format' => 'csv']))
        ->streamedContent();

    expect($csv)->toContain('2026-12-11 03:30');
});

test('product export writes only the chosen columns', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Toko Andi']);
    Product::factory()->for($seller, 'seller')->approved()->create(['name' => 'Pulpen', 'price' => 4321]);

    $csv = $this->actingAs($this->admin)
        ->get(route('admin.products.export', ['columns' => ['price', 'name'], 'format' => 'csv']))
        ->assertOk()
        ->streamedContent();

    expect($csv)->toContain('Nama,Harga')->toContain('Pulpen,4321')->not->toContain('Toko Andi');
});

test('user export follows the tab, the filters and the chosen columns', function () {
    SchoolMember::factory()->create(['name' => 'Budi Siswa', 'identity_number' => '00123']);
    SchoolMember::factory()->create(['name' => 'Sari Siswa']);
    SchoolMember::factory()->teacher()->create(['name' => 'Pak Guru']);

    $csv = $this->actingAs($this->admin)
        ->get(route('admin.users.export', ['tab' => 'student', 'q' => 'Budi', 'columns' => ['name', 'identity'], 'format' => 'csv']))
        ->assertOk()
        ->streamedContent();

    expect($csv)->toContain('00123')->not->toContain('Sari Siswa')->not->toContain('Pak Guru')->not->toContain('Email');

    $staff = $this->actingAs($this->admin)
        ->get(route('admin.users.export', ['tab' => 'staff', 'columns' => ['email', 'role'], 'format' => 'csv']))
        ->streamedContent();

    expect($staff)->toContain($this->admin->email)->not->toContain('Budi Siswa');
});

test('dashboard report is loaded only on request', function () {
    adminExportOrder('TRX-A', OrderItemStatus::Completed, PaymentStatus::Paid);

    $this->actingAs($this->admin)
        ->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->missing('report')
            ->reloadOnly('report', fn (Assert $reload) => $reload
                ->where('report.sellers.rows.0', ['Toko TRX-A', 1, 5000])
                ->where('report.products.rows.0.0', 'Barang TRX-A')
                ->has('report.departments.head', 4)
                ->has('report.users.rows')));
});

test('only an admin can export', function (string $route) {
    $this->actingAs(User::factory()->create(['role' => UserRole::Buyer]))
        ->get(route($route, ['tab' => 'student', 'columns' => ['name']]))
        ->assertForbidden();
})->with(['admin.orders.export', 'admin.users.export', 'admin.products.export']);

test('order list tells which admin actions are possible', function () {
    adminExportOrder('TRX-A', OrderItemStatus::Sent, PaymentStatus::Paid);

    $this->actingAs($this->admin)
        ->get(route('admin.orders.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('orders.data.0.can', ['cancel' => true, 'complete' => true, 'review' => true]));
});
