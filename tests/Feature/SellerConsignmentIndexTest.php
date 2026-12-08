<?php

use App\Enums\StockMovementSource;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Product;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('seller consignment page exposes price, partner and this month commission', function () {
    $this->travelTo('2026-06-21 10:00:00');

    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $upJurusan = UpJurusan::factory()->create(['name' => 'UP RPL']);
    $product = Product::factory()->create(['seller_id' => $seller->id, 'name' => 'Risol', 'price' => 6_000]);
    $consignment = UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
        'requested_quantity' => 12,
        'received_quantity' => 12,
        'sold_quantity' => 3,
        'commission_rate' => 10,
        'status' => UpJurusanConsignmentStatus::Received,
    ]);

    $movement = fn (string $at, int $commission) => UpJurusanStockMovement::query()->create([
        'up_jurusan_consignment_id' => $consignment->id,
        'up_jurusan_id' => $upJurusan->id,
        'product_id' => $product->id,
        'user_id' => $seller->id,
        'type' => 'out',
        'source' => StockMovementSource::PosSale,
        'quantity' => 1,
        'unit_price' => 6_000,
        'gross_amount' => 6_000,
        'commission_amount' => $commission,
        'seller_amount' => 6_000 - $commission,
    ])->forceFill(['created_at' => $at])->save();
    $movement('2026-05-30 10:00:00', 600);
    $movement('2026-06-02 10:00:00', 600);
    $movement('2026-06-20 10:00:00', 600);

    $this->actingAs($seller)
        ->get(route('seller.consignments.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('seller/consignments/index')
            ->where('commissionThisMonth', 1_200)
            ->where('consignments.0.product_price', 6_000)
            ->where('consignments.0.up_jurusan_id', $upJurusan->id)
            ->where('consignments.0.product_id', $product->id)
            ->where('consignments.0.seller_earnings', 16_200)
            ->has('consignments.0.created_at'),
        );
});
