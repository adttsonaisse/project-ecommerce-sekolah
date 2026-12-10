<?php

use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductStatus;
use App\Enums\StoreConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Notification;
use App\Models\OrderItem;
use App\Models\Position;
use App\Models\StoreConsignment;
use App\Models\User;
use App\Support\ActorLifecycle;
use App\Support\StoreConsignments;
use Carbon\CarbonImmutable;
use Illuminate\Validation\ValidationException;

beforeEach(function () {
    Category::factory()->create();
    $student = Position::query()->firstOrCreate(['code' => Position::STUDENT], ['name' => 'Siswa']);
    $this->seller = User::factory()->create(['role' => UserRole::Seller]);
    $this->consignor = User::factory()->create(['role' => UserRole::Buyer, 'name' => 'Nisa Rahma']);
    $this->consignor->forceFill(['position_id' => $student->id])->save();
});

function consignmentTerms(array $overrides = []): array
{
    return ['product_name' => 'Brownies kukus', 'price' => 5000, 'daily_quantity' => 20, 'commission_rate' => 10, 'unsold' => 'return', ...$overrides];
}

function storeConsignment(User $seller, User $consignor, array $attributes = []): StoreConsignment
{
    return StoreConsignment::query()->create([
        'seller_id' => $seller->id, 'consignor_id' => $consignor->id, 'consignor_name' => $consignor->name,
        'consignor_type' => 'student', 'status' => StoreConsignmentStatus::Offered, ...consignmentTerms(), ...$attributes,
    ]);
}

function consignedSale(StoreConsignment $consignment, int $quantity, array $attributes = []): void
{
    OrderItem::factory()->create([
        'product_id' => $consignment->refresh()->product_id, 'quantity' => $quantity, 'price' => 5000, 'subtotal' => $quantity * 5000,
        'status' => OrderItemStatus::Completed, 'payment_status' => PaymentStatus::Paid, ...$attributes,
    ]);
}

test('a seller finds someone and sends them an agreement', function () {
    $this->actingAs($this->seller);
    $this->getJson(route('seller.consignors.accounts', ['q' => 'nisa', 'type' => 'student']))
        ->assertJsonCount(1)->assertJsonPath('0.id', $this->consignor->id)->assertJsonMissing(['email' => $this->consignor->email]);
    $this->getJson(route('seller.consignors.accounts', ['q' => 'nisa', 'type' => 'staff']))->assertJsonCount(0);

    $data = consignmentTerms(['type' => 'student', 'account_id' => $this->consignor->id]);
    $this->post(route('seller.consignors.store'), [...$data, 'account_id' => $this->seller->id])->assertSessionHasErrors('account_id');
    $this->post(route('seller.consignors.store'), [...$data, 'commission_rate' => 90])->assertSessionHasErrors('commission_rate');
    $this->post(route('seller.consignors.store'), $data)->assertSessionHasNoErrors();

    $consignment = StoreConsignment::query()->sole();
    expect($consignment->status)->toBe(StoreConsignmentStatus::Offered)
        ->and(Notification::query()->where('user_id', $this->consignor->id)->exists())->toBeTrue();

    $this->actingAs(User::factory()->create())->post(route('consignments.agree', $consignment))->assertForbidden();
    $this->actingAs($this->consignor);
    $this->get(route('consignments.index'))->assertInertia(fn ($page) => $page->component('consignments/index')->has('consignments', 1));
    $this->post(route('consignments.agree', $consignment))->assertSessionHasNoErrors();
    $this->post(route('consignments.agree', $consignment))->assertSessionHasErrors('consignment');

    $product = $consignment->refresh()->product;
    expect($consignment->status)->toBe(StoreConsignmentStatus::Active)
        ->and($product->seller_id)->toBe($this->seller->id)
        ->and($product->status)->toBe(ProductStatus::Draft)
        ->and($product->stock)->toBe(0);
});

test('people without an account start right away', function () {
    $this->actingAs($this->seller)->post(route('seller.consignors.store'), consignmentTerms(['type' => 'outside', 'name' => 'Ibu Siti']))
        ->assertSessionHasNoErrors();

    expect(StoreConsignment::query()->sole()->status)->toBe(StoreConsignmentStatus::Active);
});

test('a seller declines or answers an application', function () {
    $this->actingAs($this->consignor);
    $apply = fn () => $this->post(route('consignments.store'), [
        'seller_id' => $this->seller->id, 'product_name' => 'Brownies', 'price' => 5000, 'daily_quantity' => 10,
    ]);
    $this->post(route('consignments.store'), ['seller_id' => $this->consignor->id, 'product_name' => 'X', 'price' => 5000, 'daily_quantity' => 1])
        ->assertSessionHasErrors('seller_id');
    $apply()->assertSessionHasNoErrors();
    $apply()->assertSessionHasNoErrors();
    [$first, $second] = StoreConsignment::query()->orderBy('id')->get()->all();

    $this->actingAs(User::factory()->create(['role' => UserRole::Seller]))
        ->post(route('seller.consignors.decline', $first), ['reason' => 'x'])->assertForbidden();

    $this->actingAs($this->seller);
    $this->get(route('seller.consignments.index'))->assertInertia(fn ($page) => $page->has('consignors', 2));
    $this->post(route('seller.consignors.decline', $first), ['reason' => ''])->assertSessionHasErrors('reason');
    $this->post(route('seller.consignors.decline', $first), ['reason' => 'Rak penuh'])->assertSessionHasNoErrors();
    $this->post(route('seller.consignors.offer', $first), consignmentTerms())->assertSessionHasErrors('consignment');
    $this->post(route('seller.consignors.offer', $second), consignmentTerms(['commission_rate' => 15]))->assertSessionHasNoErrors();

    expect($first->refresh()->response)->toBe('Rak penuh')
        ->and($second->refresh()->status)->toBe(StoreConsignmentStatus::Offered)
        ->and($second->commission_rate)->toBe(15);

    $this->actingAs($this->consignor)->post(route('consignments.refuse', $second))->assertSessionHasNoErrors();
    expect($second->refresh()->status)->toBe(StoreConsignmentStatus::Ended);
});

test('paid sales become what the store owes, minus its cut', function () {
    $consignment = storeConsignment($this->seller, $this->consignor);
    $this->actingAs($this->consignor)->post(route('consignments.agree', $consignment));
    consignedSale($consignment, 3);
    consignedSale($consignment, 5, ['payment_status' => PaymentStatus::Unpaid]);
    consignedSale($consignment, 5, ['status' => OrderItemStatus::Cancelled]);

    $this->actingAs($this->seller);
    $this->get(route('seller.consignments.index'))->assertInertia(fn ($page) => $page
        ->where('consignors.0.sold', 3)->where('consignors.0.gross', 15000)
        ->where('consignors.0.commission', 1500)->where('consignors.0.unpaid', 13500));

    $this->post(route('seller.consignors.pay', $consignment), ['amount' => 13501, 'method' => 'cash'])->assertSessionHasErrors('amount');
    $this->post(route('seller.consignors.pay', $consignment), ['amount' => 13500, 'method' => 'transfer'])->assertSessionHasNoErrors();
    $this->post(route('seller.consignors.pay', $consignment), ['amount' => 13500, 'method' => 'transfer'])->assertSessionHasErrors('amount');

    $this->post(route('seller.consignors.pay', $consignment), ['amount' => 1, 'method' => 'qris'])->assertSessionHasErrors('method');
    $this->get(route('seller.consignments.index'))->assertInertia(fn ($page) => $page
        ->where('consignors.0.paid', 13500)->where('consignors.0.last_payout.method', 'Transfer'));

    expect(fn () => ActorLifecycle::assertCanDeleteAccount($this->consignor))->toThrow(ValidationException::class);
});

test('ending an agreement empties the shelf and stops counting sales', function () {
    $consignment = storeConsignment($this->seller, $this->consignor);
    $this->actingAs($this->consignor)->post(route('consignments.agree', $consignment));
    $consignment->refresh()->product->update(['stock' => 8]);
    consignedSale($consignment, 2);

    $this->travel(1)->hours();
    $this->actingAs($this->seller)->post(route('seller.consignors.end', $consignment))->assertSessionHasNoErrors();
    $this->travel(1)->hours();
    consignedSale($consignment, 4);

    expect($consignment->refresh()->product->stock)->toBe(0);
    $this->get(route('seller.consignments.index'))->assertInertia(fn ($page) => $page->where('consignors.0.sold', 2)->where('consignors.0.unpaid', 9000));
});

function activeConsignment(User $seller, User $consignor, array $attributes = []): StoreConsignment
{
    $consignment = storeConsignment($seller, $consignor, $attributes);
    StoreConsignments::activate($consignment);
    $consignment->product->update(['stock' => 6, 'status' => ProductStatus::Approved]);

    return $consignment->refresh();
}

test('the agreed price is locked while the agreement runs', function () {
    $consignment = activeConsignment($this->seller, $this->consignor);
    $product = $consignment->product;
    $data = [
        'category_id' => $product->category_id, 'name' => 'Brownies enak', 'description' => 'Brownies kukus cokelat lembut.',
        'price' => 5000, 'fulfillment_type' => 'ready_stock',
    ];

    $this->actingAs($this->seller);
    $this->get(route('seller.products.edit', $product))->assertInertia(fn ($page) => $page->where('product.price_locked', true));
    $this->put(route('seller.products.update', $product), [...$data, 'price' => 3000])->assertSessionHasErrors('price');
    $this->put(route('seller.products.update', $product), [
        ...$data, 'variant_label' => 'Rasa', 'variants' => [['name' => 'Cokelat', 'price' => 3000, 'stock' => 5]],
    ])->assertSessionHasErrors('variants');
    $this->put(route('seller.products.update', $product), $data)->assertSessionHasNoErrors();
    $this->delete(route('seller.products.destroy', $product))->assertSessionHasErrors('product');
    expect($product->refresh()->name)->toBe('Brownies enak')->and($product->price)->toBe(5000);

    $this->post(route('seller.consignors.end', $consignment));
    $this->put(route('seller.products.update', $product), [...$data, 'price' => 3000])->assertSessionHasNoErrors();
    expect($product->refresh()->price)->toBe(3000);
});

test('an agreed discount only runs in the afternoon of one day', function () {
    $consignment = activeConsignment($this->seller, $this->consignor, ['unsold' => 'discount']);
    $returning = activeConsignment($this->seller, $this->consignor);
    $discount = fn (StoreConsignment $on, int $percent) => $this->post(route('seller.consignors.discount', $on), ['percent' => $percent]);
    $this->actingAs($this->seller);

    $this->travelTo(CarbonImmutable::parse('2026-12-10 12:59', 'Asia/Jakarta'));
    $discount($consignment, 20)->assertSessionHasErrors('percent');

    $this->travelTo(CarbonImmutable::parse('2026-12-10 13:00', 'Asia/Jakarta'));
    $discount($returning, 20)->assertSessionHasErrors('percent');
    $discount($consignment, 90)->assertSessionHasErrors('percent');
    $discount($consignment, 20)->assertSessionHasNoErrors();
    expect($consignment->product->refresh())->price->toBe(4000)->original_price->toBe(5000)->status->toBe(ProductStatus::Approved)
        ->and(Notification::query()->where('user_id', $this->consignor->id)->count())->toBe(1);

    $this->artisan('store-consignments:shelf reset')->assertSuccessful();
    expect($consignment->product->refresh())->price->toBe(5000)->original_price->toBeNull();

    $this->actingAs(User::factory()->create(['role' => UserRole::Seller]));
    $discount($consignment, 20)->assertForbidden();
});

test('sellers are reminded once a day and return what is left', function () {
    $consignment = activeConsignment($this->seller, $this->consignor);
    activeConsignment($this->seller, $this->consignor, ['unsold' => 'discount', 'product_name' => 'Donat']);

    $this->artisan('store-consignments:shelf return')->assertSuccessful();
    $this->artisan('store-consignments:shelf return')->assertSuccessful();
    $reminder = Notification::query()->where('user_id', $this->seller->id)->sole();
    expect($reminder->description)->toBe('Masih sisa: Brownies kukus 6 pcs.');

    $this->actingAs($this->seller)->post(route('seller.consignors.leftovers', $consignment))->assertSessionHasNoErrors();
    expect($consignment->product->refresh()->stock)->toBe(0)
        ->and(Notification::query()->where('user_id', $this->consignor->id)->sole()->description)->toContain('6 pcs');

    $this->travel(1)->days();
    $this->artisan('store-consignments:shelf return')->assertSuccessful();
    expect(Notification::query()->where('user_id', $this->seller->id)->count())->toBe(1);
    $this->artisan('store-consignments:shelf nope')->assertFailed();
});

test('a consignor can take their goods back', function () {
    $consignment = activeConsignment($this->seller, $this->consignor);

    $this->actingAs(User::factory()->create())->post(route('consignments.end', $consignment))->assertForbidden();
    $this->actingAs($this->consignor)->post(route('consignments.end', $consignment))->assertSessionHasNoErrors();
    $this->post(route('consignments.end', $consignment))->assertSessionHasErrors('consignment');

    expect($consignment->refresh()->status)->toBe(StoreConsignmentStatus::Ended)
        ->and($consignment->product->stock)->toBe(0)
        ->and(Notification::query()->where('user_id', $this->seller->id)->sole()->title)->toContain('mengakhiri titipan');
});
