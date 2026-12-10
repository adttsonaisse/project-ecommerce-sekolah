<?php

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductSalesMethod;
use App\Enums\RefundStatus;
use App\Enums\StockMovementSource;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderRefund;
use App\Models\Product;
use App\Models\SellerViolation;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Support\MoneyCalculationService;

beforeEach(function () {
    $this->buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $this->seller = User::factory()->create(['role' => UserRole::Seller]);
    $this->admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->product = Product::factory()->for($this->seller, 'seller')->approved()->create(['stock' => 5, 'price' => 5000]);
    $this->order = Order::factory()->for($this->buyer)->create(['status' => OrderStatus::Paid, 'payment_status' => PaymentStatus::Paid]);
});

function paidItem(Order $order, Product $product, array $attributes = []): OrderItem
{
    return OrderItem::factory()->for($order)->for($product)->create([
        'price' => 5000, 'quantity' => 2, 'subtotal' => 10000, 'status' => OrderItemStatus::Sent,
        'payment_status' => PaymentStatus::Paid, 'payment_confirmed_at' => now(), ...$attributes,
    ]);
}

test('a buyer asks and the seller hands the money back', function () {
    $item = paidItem($this->order, $this->product);

    $this->actingAs(User::factory()->create())->post(route('orders.refund.store', $item), ['reason' => 'Rusak'])->assertNotFound();
    $this->actingAs($this->buyer);
    $this->post(route('orders.refund.store', $item), ['reason' => ''])->assertSessionHasErrors('reason');
    $this->post(route('orders.refund.store', $item), ['reason' => 'Rusak'])->assertSessionHasNoErrors();
    $this->post(route('orders.refund.store', $item), ['reason' => 'Rusak'])->assertSessionHasErrors('refund');
    $this->get(route('orders.show', $this->order))->assertInertia(fn ($page) => $page
        ->where('order.refunds.0.status.code', 'requested')->where('order.refunds.0.can.withdraw', true)->where('order.refunds.0.can.escalate', false));

    expect(Notification::query()->where('user_id', $this->seller->id)->where('title', 'Pembeli minta uang kembali')->exists())->toBeTrue();

    $this->actingAs(User::factory()->create(['role' => UserRole::Seller]))->post(route('seller.orders.refund.pay', $item))->assertForbidden();
    $this->actingAs($this->seller);
    $this->get(route('seller.orders.show', $item))->assertInertia(fn ($page) => $page->where('orderItem.refund.can.pay', true)->where('orderItem.refund.amount', 10000));
    $this->get(route('seller.orders.index'))->assertInertia(fn ($page) => $page->where('orderItems.data.0.refund.status.code', 'requested'));
    $this->post(route('seller.orders.refund.pay', $item))->assertSessionHasNoErrors();
    $this->post(route('seller.orders.refund.pay', $item))->assertSessionHasErrors('refund');

    expect($item->refresh())->status->toBe(OrderItemStatus::Cancelled)->payment_status->toBe(PaymentStatus::Refunded)
        ->and($this->product->refresh()->stock)->toBe(7)
        ->and($this->order->refresh())->status->toBe(OrderStatus::Cancelled)->payment_status->toBe(PaymentStatus::Refunded)
        ->and(OrderRefund::query()->sole())->status->toBe(RefundStatus::Paid)->amount->toBe(10000)->paid_by->toBe($this->seller->id)
        ->and(SellerViolation::query()->count())->toBe(0)
        ->and(Notification::query()->where('user_id', $this->buyer->id)->latest('id')->first()->description)->toContain('Rp 10.000');
});

test('an admin settles what the seller refused', function (bool $approve) {
    $item = paidItem($this->order, $this->product);
    $this->actingAs($this->buyer)->post(route('orders.refund.store', $item), ['reason' => 'Rusak']);
    $this->post(route('orders.refund.escalate', $item))->assertSessionHasErrors('refund');

    $this->actingAs($this->seller)->post(route('seller.orders.refund.reject', $item), ['reason' => 'Barang sudah dibuka'])->assertSessionHasNoErrors();
    $this->actingAs($this->admin)->post(route('admin.refunds.approve', $item), ['reason' => 'Ada foto'])->assertSessionHasErrors('refund');
    $this->actingAs($this->buyer)->post(route('orders.refund.escalate', $item))->assertSessionHasNoErrors();

    $this->post(route('admin.refunds.approve', $item), ['reason' => 'x'])->assertForbidden();
    $this->actingAs($this->admin);
    $this->get(route('admin.orders.index'))->assertInertia(fn ($page) => $page->has('refundQueue', 1)->where('orders.data.0.items.0.refund.status.code', 'escalated'));
    $this->post(route($approve ? 'admin.refunds.approve' : 'admin.refunds.reject', $item), ['reason' => 'Ada foto'])->assertSessionHasNoErrors();

    $response = $this->actingAs($this->seller)->post(route('seller.orders.refund.pay', $item));
    $approve ? $response->assertSessionHasNoErrors() : $response->assertSessionHasErrors('refund');

    expect($item->refresh()->payment_status)->toBe($approve ? PaymentStatus::Refunded : PaymentStatus::Paid);
})->with(['approved' => true, 'refused' => false]);

test('a buyer may withdraw, and turn to an admin when nobody answers', function () {
    $item = paidItem($this->order, $this->product);
    $this->actingAs($this->buyer)->post(route('orders.refund.store', $item), ['reason' => 'Rusak']);
    $this->delete(route('orders.refund.destroy', $item))->assertSessionHasNoErrors();
    expect(OrderRefund::query()->count())->toBe(0);

    $this->post(route('orders.refund.store', $item), ['reason' => 'Rusak'])->assertSessionHasNoErrors();
    $this->travel(2)->days();
    $this->post(route('orders.refund.escalate', $item))->assertSessionHasNoErrors();
    expect(OrderRefund::query()->sole()->status)->toBe(RefundStatus::Escalated);
});

test('only paid and recently received items can be refunded', function () {
    $recent = paidItem($this->order, $this->product, ['status' => OrderItemStatus::Completed, 'status_changed_at' => now()->subDays(2)]);
    $old = paidItem($this->order, $this->product, ['status' => OrderItemStatus::Completed, 'status_changed_at' => now()->subDays(4)]);
    $unpaid = paidItem($this->order, $this->product, ['payment_status' => PaymentStatus::Unpaid]);

    $this->actingAs($this->buyer);
    $this->post(route('orders.refund.store', $recent), ['reason' => 'Rusak'])->assertSessionHasNoErrors();
    $this->post(route('orders.refund.store', $old), ['reason' => 'Rusak'])->assertSessionHasErrors('refund');
    $this->post(route('orders.refund.store', $unpaid), ['reason' => 'Rusak'])->assertSessionHasErrors('refund');
    $this->actingAs($this->seller)->post(route('seller.orders.refund.pay', $unpaid), ['reason' => 'x'])->assertSessionHasErrors('refund');
});

test('a seller cancels a paid order by giving the money back', function () {
    $item = paidItem($this->order, $this->product, ['status' => OrderItemStatus::Pending]);
    $other = paidItem($this->order, $this->product);
    $this->order->update(['delivery_fee' => 2000]);

    $this->actingAs($this->seller);
    $this->post(route('seller.orders.refund.pay', $item))->assertSessionHasErrors('refund');
    $this->post(route('seller.orders.refund.pay', $item), ['reason' => 'Stok habis'])->assertSessionHasNoErrors();
    expect(OrderRefund::query()->sole()->amount)->toBe(10000)
        ->and(SellerViolation::query()->count())->toBe(1)
        ->and($this->order->refresh()->payment_status)->toBe(PaymentStatus::Paid);

    // The last item takes the delivery fee with it.
    $this->post(route('seller.orders.refund.pay', $other), ['reason' => 'Stok habis'])->assertSessionHasNoErrors();
    expect(OrderRefund::query()->where('order_item_id', $other->id)->sole()->amount)->toBe(12000);
});

test('the counter refunds consigned goods and its cash count follows', function () {
    $unit = UpJurusan::factory()->create();
    $picket = User::factory()->create(['role' => UserRole::PicketOfficer, 'up_jurusan_id' => $unit->id]);
    $stranger = User::factory()->create(['role' => UserRole::PicketOfficer, 'up_jurusan_id' => UpJurusan::factory()->create()->id]);
    $this->product->update(['sales_method' => ProductSalesMethod::UpJurusan, 'stock' => 0]);
    $consignment = UpJurusanConsignment::factory()->create([
        'product_id' => $this->product->id, 'seller_id' => $this->seller->id, 'up_jurusan_id' => $unit->id,
        'status' => UpJurusanConsignmentStatus::Received, 'requested_quantity' => 10, 'received_quantity' => 10, 'sold_quantity' => 2, 'commission_rate' => 10,
    ]);
    $item = paidItem($this->order, $this->product, ['payment_confirmed_by' => $picket->id]);
    UpJurusanStockMovement::query()->create([
        'up_jurusan_consignment_id' => $consignment->id, 'order_id' => $this->order->id, 'user_id' => $this->buyer->id, 'type' => 'out',
        'source' => StockMovementSource::OnlineOrder, 'quantity' => 2, 'unit_price' => 5000, 'gross_amount' => 10000, 'commission_amount' => 1000, 'seller_amount' => 9000,
    ]);
    $cash = fn (): int => $this->getJson(route('picket.shift.show'))->json('expected_cash') ?? -1;

    expect(MoneyCalculationService::sellerEarningsFromOutMovements($consignment->id))->toBe(9000);
    $this->actingAs($this->buyer)->post(route('orders.refund.store', $item), ['reason' => 'Rusak'])->assertSessionHasNoErrors();
    expect(Notification::query()->where('user_id', $picket->id)->where('title', 'Pembeli minta uang kembali')->exists())->toBeTrue();

    $this->actingAs($this->seller)->post(route('seller.orders.refund.pay', $item))->assertForbidden();
    $this->actingAs($stranger)->post(route('picket.orders.refund.pay', $item))->assertForbidden();
    $this->actingAs($picket);
    $this->get(route('picket.orders'))->assertInertia(fn ($page) => $page->where('order_items.0.refund.status.code', 'requested'));
    $before = $cash();
    $this->post(route('picket.orders.refund.pay', $item))->assertSessionHasNoErrors();

    expect($before)->toBe(10000)
        ->and($cash())->toBe(0)
        ->and($consignment->refresh()->sold_quantity)->toBe(0)
        ->and(MoneyCalculationService::sellerEarningsFromOutMovements($consignment->id))->toBe(0);
});
