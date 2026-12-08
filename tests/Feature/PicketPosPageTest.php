<?php

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Product;
use App\Models\UpJurusan;
use App\Models\UpJurusanPosSale;
use App\Models\User;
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
