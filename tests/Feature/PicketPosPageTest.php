<?php

use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Position;
use App\Models\Product;
use App\Models\SchoolClass;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanDailyReport;
use App\Models\UpJurusanPosSale;
use App\Models\User;
use Database\Seeders\SchoolReferenceSeeder;
use Inertia\Testing\AssertableInertia as Assert;

test('picket pos lists product photo and category plus today sales log', function () {
    $this->travelTo('2026-06-21 09:44:00');

    $up = UpJurusan::factory()->create();
    $otherUp = UpJurusan::factory()->create();
    $picket = User::factory()->create(['role' => UserRole::PicketOfficer, 'up_jurusan_id' => $up->id]);
    $category = Category::factory()->create(['name' => 'Alat Tulis']);
    Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $up->id,
        'category_id' => $category->id,
        'name' => 'Notebook A5',
        'price' => 12_000,
        'stock' => 20,
        'image' => 'products/notebook.jpg',
        'status' => ProductStatus::Approved,
    ]);

    $sale = fn (UpJurusan $owner, string $code, int $total, string $at) => UpJurusanPosSale::query()->create([
        'up_jurusan_id' => $owner->id,
        'user_id' => $picket->id,
        'code' => $code,
        'total_quantity' => 1,
        'total_amount' => $total,
    ])->forceFill(['created_at' => $at])->save();
    $sale($up, 'TRX-20260620090000-OLD1', 9_000, '2026-06-20 09:00:00');
    $sale($up, 'TRX-20260621080000-AAA1', 10_000, '2026-06-21 08:00:00');
    $sale($up, 'TRX-20260621094100-BBB2', 28_000, '2026-06-21 09:41:00');
    $sale($otherUp, 'TRX-20260621090000-XXX9', 50_000, '2026-06-21 09:00:00');

    $this->actingAs($picket)
        ->get(route('picket.pos'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/up-jurusan/consignments/index')
            ->where('pos_products.0.product_name', 'Notebook A5')
            ->where('pos_products.0.image', 'products/notebook.jpg')
            ->where('pos_products.0.category', 'Alat Tulis')
            ->where('today_sales.count', 2)
            ->where('today_sales.total', 38_000)
            ->where('today_sales.last_code', 'TRX-20260621094100-BBB2'),
        );
});

test('picket dashboard, receiving, orders, reports and settings expose redesigned props', function () {
    $this->travelTo('2026-06-21 09:44:00');
    $this->seed(SchoolReferenceSeeder::class);

    $up = UpJurusan::factory()->create(['name' => 'UP DKV']);
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $up->id,
    ]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $schoolClass = SchoolClass::query()->firstOrFail();
    $studentPosition = Position::query()
        ->where('code', Position::STUDENT)
        ->firstOrFail();
    $buyer = User::factory()->create([
        'role' => UserRole::Buyer,
        'class_id' => $schoolClass->id,
        'position_id' => $studentPosition->id,
    ]);

    $lowStockProduct = Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $up->id,
        'name' => 'Pulpen Gel',
        'price' => 5_000,
        'stock' => 2,
        'sales_method' => ProductSalesMethod::UpJurusan,
        'status' => ProductStatus::Approved,
    ]);

    $consignedProduct = Product::factory()->create([
        'seller_id' => $seller->id,
        'up_jurusan_id' => $up->id,
        'name' => 'Kue Basah',
        'price' => 2_500,
        'image' => 'products/kue.jpg',
        'sales_method' => ProductSalesMethod::UpJurusan,
        'status' => ProductStatus::Approved,
    ]);

    UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $consignedProduct->id,
        'up_jurusan_id' => $up->id,
        'requested_quantity' => 20,
        'received_quantity' => 0,
        'sold_quantity' => 0,
        'commission_rate' => 20,
        'status' => 'approved',
    ]);

    $order = Order::factory()->for($buyer)->create();
    OrderItem::factory()->for($order)->for($lowStockProduct)->create([
        'product_name' => 'Pulpen Gel',
        'quantity' => 2,
        'subtotal' => 10_000,
    ]);

    UpJurusanDailyReport::query()->create([
        'up_jurusan_id' => $up->id,
        'user_id' => $picket->id,
        'report_date' => '2026-06-20',
        'total_sold' => 12,
        'total_revenue' => 150_000,
        'submitted_at' => '2026-06-20 14:00:00',
    ]);

    $this->actingAs($picket)
        ->get(route('picket.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/dashboard')
            ->where('stock_attention.0.product_name', 'Pulpen Gel')
            ->where('stock_attention.0.available_quantity', 2)
            ->where('picketOfficerHeader.upJurusanName', 'UP DKV')
            ->where('picketOfficerHeader.pendingReceivingCount', 1),
        );

    $this->actingAs($picket)
        ->get(route('picket.receiving'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/receiving')
            ->where('consignments.0.image', 'products/kue.jpg')
            ->where('consignments.0.unit_price', 2_500)
            ->where('consignments.0.commission_rate', 20),
        );

    $this->actingAs($picket)
        ->get(route('picket.orders'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/orders')
            ->where('order_items.0.buyer_meta', $schoolClass->name),
        );

    $this->actingAs($picket)
        ->get(route('picket.reports'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/reports')
            ->where('previous_reports.0.report_date', '2026-06-20')
            ->where('previous_reports.0.total_revenue', 150_000),
        );

    $this->actingAs($picket)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/profile')
            ->where('profileContext.up_jurusan.name', 'UP DKV'),
        );
});
