<?php

use App\Enums\OrderItemStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Notification;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\SchoolMember;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanPosSale;
use App\Models\UpJurusanShift;
use App\Models\User;

beforeEach(function () {
    $this->unit = UpJurusan::factory()->create();
    $this->picket = User::factory()->create(['role' => UserRole::PicketOfficer]);
    $this->picket->forceFill(['up_jurusan_id' => $this->unit->id])->save();
    $this->buyer = User::factory()->create(['role' => UserRole::Buyer, 'name' => 'Sinta Dewi']);
});

function unitProduct(UpJurusan $unit): Product
{
    return Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $unit->id,
        'status' => ProductStatus::Approved,
        'sales_method' => ProductSalesMethod::UpJurusan,
        'price' => 5000,
        'stock' => 10,
    ]);
}

test('ending a shift records the cash, tells the admin, and signs out', function () {
    $this->actingAs($this->picket)->post(route('picket.up-jurusan.sales.store'), [
        'items' => [['id' => unitProduct($this->unit)->id, 'source' => 'product', 'quantity' => 3]],
    ])->assertSessionHasNoErrors();
    OrderItem::factory()->create([
        'price' => 8000, 'quantity' => 1, 'status' => OrderItemStatus::Completed,
        'payment_status' => PaymentStatus::Paid, 'payment_method' => PaymentMethod::Cash,
        'payment_confirmed_by' => $this->picket->id, 'payment_confirmed_at' => now(),
    ]);
    OrderItem::factory()->create([
        'price' => 9000, 'quantity' => 1,
        'payment_status' => PaymentStatus::Paid, 'payment_method' => PaymentMethod::Transfer,
        'payment_confirmed_by' => $this->picket->id, 'payment_confirmed_at' => now(),
    ]);

    $this->getJson(route('picket.shift.show'))->assertOk()->assertJson([
        'transactions' => 1,
        'online_orders' => 2,
        'expected_cash' => 23000,
    ]);

    $this->post(route('picket.shift.end'), [])->assertSessionHasErrors('counted_cash');
    $this->post(route('picket.shift.end'), ['counted_cash' => 20000])->assertRedirect(route('login'));
    $this->assertGuest();

    $shift = UpJurusanShift::query()->sole();
    expect($shift->expected_cash)->toBe(23000)
        ->and($shift->counted_cash)->toBe(20000)
        ->and(Notification::query()->where('user_id', $this->unit->admin_jurusan_id)->sole()->title)->toContain('Rp 3.000');
});

test('a new shift starts where the last one ended', function () {
    $this->travelTo('2026-12-10 02:00:00');
    $sale = ['up_jurusan_id' => $this->unit->id, 'user_id' => $this->picket->id, 'total_quantity' => 1];
    UpJurusanPosSale::query()->create([...$sale, 'code' => 'A-1', 'total_amount' => 1000]);
    $this->travelTo('2026-12-10 03:00:00');
    $this->actingAs($this->picket)->post(route('picket.shift.end'), ['counted_cash' => 1000]);

    $this->travelTo('2026-12-10 04:00:00');
    UpJurusanPosSale::query()->create([...$sale, 'code' => 'A-2', 'total_amount' => 2500]);
    $this->actingAs($this->picket)->getJson(route('picket.shift.show'))->assertJson([
        'transactions' => 1,
        'expected_cash' => 2500,
    ]);
});

test('pausing the unit stops its online orders for buyers', function () {
    $product = unitProduct($this->unit);

    $this->actingAs($this->picket)
        ->post(route('picket.sales.pause'), ['duration' => '30m', 'message' => 'Konter ramai.'])
        ->assertSessionHasNoErrors();
    $this->actingAs($this->buyer)
        ->post(route('cart.items.store', $product), ['quantity' => 1])
        ->assertSessionHasErrors('cart');

    $this->travel(31)->minutes();
    $this->post(route('cart.items.store', $product), ['quantity' => 1])->assertSessionHasNoErrors();
});

test('picket officers find buyers by name or NIS', function () {
    $member = SchoolMember::factory()->create(['identity_number' => '778899']);
    $member->forceFill(['user_id' => $this->buyer->id])->save();
    User::factory()->create(['role' => UserRole::Seller, 'name' => 'Sinta Penjual']);

    $this->actingAs($this->picket);
    $this->getJson(route('picket.buyers.search', ['q' => 'sinta']))
        ->assertJsonCount(1, 'buyers')
        ->assertJsonPath('buyers.0.id', $this->buyer->id);
    $this->getJson(route('picket.buyers.search', ['q' => '7788']))->assertJsonPath('buyers.0.id', $this->buyer->id);
    $this->getJson(route('picket.buyers.search', ['q' => 's']))->assertJsonCount(0, 'buyers');
    $this->getJson(route('picket.buyers.search', ['q' => '%%']))->assertJsonCount(0, 'buyers');
    $this->actingAs($this->buyer)->getJson(route('picket.buyers.search', ['q' => 'sinta']))->assertForbidden();
});

test('an attached buyer gets the receipt, others do not', function () {
    $items = [['id' => unitProduct($this->unit)->id, 'source' => 'product', 'quantity' => 1]];

    $this->actingAs($this->picket)
        ->post(route('picket.up-jurusan.sales.store'), ['items' => $items, 'buyer_id' => $this->picket->id])
        ->assertSessionHasErrors('buyer_id');
    $this->post(route('picket.up-jurusan.sales.store'), ['items' => $items, 'buyer_id' => $this->buyer->id])
        ->assertSessionHasNoErrors();

    $sale = UpJurusanPosSale::query()->sole();
    expect($sale->buyer_id)->toBe($this->buyer->id)
        ->and(Notification::query()->where('user_id', $this->buyer->id)->where('key', "pos-sale:{$sale->id}")->exists())->toBeTrue();

    $this->actingAs($this->buyer)->get(route('pos-receipts.show', $sale))->assertOk();
    $this->actingAs(User::factory()->create())->get(route('pos-receipts.show', $sale))->assertForbidden();
});

test('returned goods go back to the seller and are not sold', function () {
    $fresh = UpJurusanConsignment::factory()->create(['up_jurusan_id' => $this->unit->id, 'status' => UpJurusanConsignmentStatus::Approved, 'commission_rate' => 10]);
    $partly = UpJurusanConsignment::factory()->create(['up_jurusan_id' => $this->unit->id, 'status' => UpJurusanConsignmentStatus::Received, 'received_quantity' => 4, 'commission_rate' => 10]);

    $this->actingAs($this->picket);
    foreach ([$fresh, $partly] as $consignment) {
        $this->post(route('picket.up-jurusan.consignments.return', $consignment), ['reason' => 'Kemasan rusak'])
            ->assertSessionHasNoErrors();
    }

    expect($fresh->refresh()->status)->toBe(UpJurusanConsignmentStatus::Cancelled)
        ->and($fresh->note)->toContain('Kemasan rusak')
        ->and($partly->refresh()->status)->toBe(UpJurusanConsignmentStatus::Received)
        ->and($partly->requested_quantity)->toBe(4)
        ->and(Notification::query()->where('user_id', $fresh->seller_id)->exists())->toBeTrue()
        ->and(Notification::query()->where('user_id', $this->unit->admin_jurusan_id)->count())->toBe(2);

    // Nothing left to return, and other units' goods are off limits.
    $this->post(route('picket.up-jurusan.consignments.return', $partly), ['reason' => 'x'])->assertSessionHasErrors('reason');
    $other = UpJurusanConsignment::factory()->create(['status' => UpJurusanConsignmentStatus::Approved]);
    $this->post(route('picket.up-jurusan.consignments.return', $other), ['reason' => 'x'])->assertForbidden();
});
