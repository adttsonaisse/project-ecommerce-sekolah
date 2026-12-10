<?php

use App\Enums\OrderItemStatus;
use App\Enums\ProductFulfillmentType;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Notification;
use App\Models\OrderItem;
use App\Models\PicketDuty;
use App\Models\Product;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanDailyReport;
use App\Models\UpJurusanSemester;
use App\Models\User;
use App\Support\OpeningHours;
use App\Support\SalesAvailability;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification as NotificationFacade;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->admin = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $this->unit = UpJurusan::factory()->create(['admin_jurusan_id' => $this->admin->id]);
    $this->picket = User::factory()->create(['role' => UserRole::PicketOfficer]);
    $this->picket->forceFill(['up_jurusan_id' => $this->unit->id])->save();
});

function departmentProduct(UpJurusan $unit, array $attributes = []): Product
{
    return Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $unit->id,
        'status' => ProductStatus::Approved,
        'sales_method' => ProductSalesMethod::UpJurusan,
        'stock' => 10,
        ...$attributes,
    ]);
}

function departmentConsignment(UpJurusan $unit, array $attributes = []): UpJurusanConsignment
{
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->create([
        'seller_id' => $seller->id, 'status' => ProductStatus::Approved,
        'sales_method' => ProductSalesMethod::UpJurusan, 'price' => 10000, 'stock' => 0,
    ]);

    return UpJurusanConsignment::query()->create([
        'product_id' => $product->id, 'seller_id' => $seller->id, 'up_jurusan_id' => $unit->id,
        'requested_quantity' => 20, 'status' => UpJurusanConsignmentStatus::PendingApproval,
        ...$attributes,
    ]);
}

const WEEK = [
    'mon_thu' => ['open' => '07:00', 'close' => '14:00'],
    'fri' => ['open' => '07:00', 'close' => '11:00'],
    'sat' => null,
    'sun' => null,
];

test('the admin edits the unit that buyers see', function () {
    Storage::fake('public');

    $this->actingAs($this->admin)->post(route('admin-jurusan.unit.update'), [
        'name' => 'Kantin AKL', 'category' => 'Makanan', 'location' => 'Ruang 104', 'description' => 'Camilan',
        'allows_pre_orders' => '0', 'accepts_consignment' => '0',
        'photo' => UploadedFile::fake()->image('unit.jpg', 300, 300),
    ])->assertSessionHasNoErrors();

    $unit = $this->unit->refresh();
    expect($unit->name)->toBe('Kantin AKL')
        ->and($unit->allows_pre_orders)->toBeFalse()
        ->and($unit->accepts_consignment)->toBeFalse();
    Storage::disk('public')->assertExists($unit->photo_path);

    $this->get(route('admin-jurusan.up-jurusan.index'))->assertInertia(fn ($page) => $page
        ->where('upJurusans.0.location', 'Ruang 104')
        ->where('upJurusans.0.is_open', true));
});

test('a unit that stopped taking consignments is not offered to sellers', function () {
    $this->unit->forceFill(['accepts_consignment' => false])->save();
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    $this->actingAs($seller)->get(route('seller.products.create'))
        ->assertInertia(fn ($page) => $page->where('upJurusans', []));
    $this->post(route('seller.products.store'), [
        'sales_method' => ProductSalesMethod::UpJurusan->value, 'up_jurusan_id' => $this->unit->id,
    ])->assertSessionHasErrors('up_jurusan_id');
});

test('opening hours close the unit outside them', function () {
    $this->actingAs($this->admin);
    $this->put(route('admin-jurusan.unit.hours'), ['hours' => [...WEEK, 'fri' => ['open' => '11:00', 'close' => '07:00']]])
        ->assertSessionHasErrors('hours.fri.close');
    $this->put(route('admin-jurusan.unit.hours'), ['hours' => array_fill_keys(OpeningHours::DAYS, null)])
        ->assertSessionHasErrors('hours');
    $this->put(route('admin-jurusan.unit.hours'), ['hours' => WEEK, 'pre_order_cutoff' => '09:00'])
        ->assertSessionHasNoErrors();

    $product = departmentProduct($this->unit);
    $preOrder = departmentProduct($this->unit, ['fulfillment_type' => ProductFulfillmentType::PreOrder]);
    $reason = fn (Product $item): ?string => SalesAvailability::reasonFor($item->fresh());

    // Thursday 10 December 2026, in Jakarta time.
    $this->travelTo('2026-12-10 08:00:00 +07:00');
    expect($reason($product))->toBeNull()->and($reason($preOrder))->toBeNull();
    $this->travelTo('2026-12-10 09:30:00 +07:00');
    expect($reason($product))->toBeNull()->and($reason($preOrder))->toContain('09.00');
    $this->travelTo('2026-12-10 15:00:00 +07:00');
    expect($reason($product))->toContain('besok pukul 07.00');
    $this->travelTo('2026-12-11 12:00:00 +07:00');
    expect($reason($product))->toContain('Senin pukul 07.00');
});

test('turning pre-orders off blocks only pre-order products', function () {
    $this->unit->forceFill(['allows_pre_orders' => false])->save();

    expect(SalesAvailability::reasonFor(departmentProduct($this->unit)))->toBeNull()
        ->and(SalesAvailability::reasonFor(departmentProduct($this->unit, ['fulfillment_type' => ProductFulfillmentType::PreOrder])))
        ->toContain('pre-order');
});

test('the admin pauses and resumes the unit', function () {
    $this->actingAs($this->admin)->post(route('admin-jurusan.unit.pause'), ['duration' => 'manual'])->assertSessionHasNoErrors();
    expect($this->unit->refresh()->isSalesPaused())->toBeTrue();
    $this->delete(route('admin-jurusan.unit.resume'));
    expect($this->unit->refresh()->isSalesPaused())->toBeFalse();
});

test('access switches keep the officer out of those features', function () {
    $this->actingAs($this->admin)->put(route('admin-jurusan.officers.update', $this->picket), [
        'name' => 'Rina Aulia', 'class_id' => null, 'phone' => '0812-5567-0912', 'access' => ['receiving'],
    ])->assertSessionHasNoErrors();
    expect($this->picket->refresh()->name)->toBe('Rina Aulia');

    $this->actingAs($this->picket);
    $this->get(route('picket.pos'))->assertRedirect(route('picket.dashboard'));
    $this->post(route('picket.up-jurusan.sales.store'), ['items' => []])->assertRedirect(route('picket.dashboard'));
    $this->get(route('picket.receiving'))->assertOk();
});

test('only the admin of the unit manages its officer', function () {
    $other = User::factory()->create(['role' => UserRole::AdminJurusan]);

    $this->actingAs($other);
    $this->put(route('admin-jurusan.officers.update', $this->picket), ['name' => 'X', 'access' => []])->assertForbidden();
    $this->post(route('admin-jurusan.officers.password', $this->picket), ['method' => 'temporary'])->assertForbidden();
    $this->get(route('admin-jurusan.officers.sessions', $this->picket))->assertForbidden();
    $this->post(route('admin-jurusan.officers.deactivate', $this->picket))->assertForbidden();
    $this->post(route('admin-jurusan.unit.pause'), ['duration' => 'manual'])->assertNotFound();
});

test('a temporary password must be replaced before anything else', function () {
    DB::table('sessions')->insert(['id' => 'tablet', 'user_id' => $this->picket->id, 'payload' => '', 'last_activity' => now()->timestamp]);

    $this->actingAs($this->admin)->post(route('admin-jurusan.officers.password', $this->picket), ['method' => 'temporary'])
        ->assertSessionHas('temporary_password');
    $temporary = session('temporary_password');

    expect(Hash::check($temporary, $this->picket->refresh()->password))->toBeTrue()
        ->and(DB::table('sessions')->where('user_id', $this->picket->id)->exists())->toBeFalse();

    $this->actingAs($this->picket)->get(route('picket.dashboard'))->assertRedirect(route('security.edit'));
    $this->put(route('user-password.update'), [
        'current_password' => $temporary, 'password' => 'Baru-sekali-99!', 'password_confirmation' => 'Baru-sekali-99!',
    ])->assertSessionHasNoErrors();
    $this->get(route('picket.dashboard'))->assertOk();
});

test('a reset link goes to the officer email', function () {
    NotificationFacade::fake();

    $this->actingAs($this->admin)->post(route('admin-jurusan.officers.password', $this->picket), ['method' => 'link'])
        ->assertSessionHasNoErrors();

    NotificationFacade::assertSentTo($this->picket, ResetPassword::class);
});

test('signing out everywhere ends every session', function () {
    DB::table('sessions')->insert([
        'id' => 'tablet', 'user_id' => $this->picket->id, 'payload' => '', 'last_activity' => now()->timestamp,
        'user_agent' => 'Mozilla/5.0 (Linux; Android 14) Chrome/126',
    ]);

    $this->actingAs($this->admin)->getJson(route('admin-jurusan.officers.sessions', $this->picket))
        ->assertJsonPath('sessions.0.device', 'Android · Chrome')
        ->assertJsonPath('sessions.0.active', true)
        ->assertDontSee('tablet');
    $this->delete(route('admin-jurusan.officers.sign-out', $this->picket));
    expect(DB::table('sessions')->where('user_id', $this->picket->id)->exists())->toBeFalse();
});

test('deactivating takes the officer off duty', function () {
    $this->actingAs($this->admin)->post(route('admin-jurusan.officers.deactivate', $this->picket))->assertSessionHasNoErrors();

    expect($this->picket->refresh()->up_jurusan_id)->toBeNull()->and($this->picket->isExpired())->toBeTrue();
});

test('a schedule for one week overrides the weekly one', function () {
    $this->travelTo('2026-12-10 08:00:00 +07:00');
    $days = fn (string $start): array => array_map(fn (int $weekday): array => [
        'weekday' => $weekday, 'starts_at' => $weekday === 4 ? null : $start, 'ends_at' => $weekday === 4 ? null : '14:00',
    ], range(1, 5));

    $this->actingAs($this->admin);
    $this->put(route('admin-jurusan.officers.schedule', $this->picket), ['repeat' => 'always', 'days' => $days('07:00')])->assertSessionHasNoErrors();
    $this->put(route('admin-jurusan.officers.schedule', $this->picket), ['repeat' => 'week', 'days' => $days('09:00')])->assertSessionHasNoErrors();

    expect(PicketDuty::week($this->picket->id, '2026-12-07')[1]['starts_at'])->toBe('09:00')
        ->and(PicketDuty::week($this->picket->id, '2026-12-07')[4]['off'])->toBeTrue()
        ->and(PicketDuty::week($this->picket->id, '2026-12-14')[1]['starts_at'])->toBe('07:00')
        ->and(Notification::query()->where('user_id', $this->picket->id)->count())->toBe(1);

    $this->put(route('admin-jurusan.officers.schedule', $this->picket), ['repeat' => 'always', 'days' => $days('15:00')])->assertSessionHasErrors();
    $this->get(route('admin-jurusan.picket-officer.create'))->assertInertia(fn ($page) => $page
        ->where('picketStats.week_schedule.0.starts_at', '09:00')
        ->where('picketStats.week_schedule.3.status', 'off'));
});

test('a request for changes goes to the seller and back', function () {
    $consignment = departmentConsignment($this->unit);

    $this->actingAs($this->admin)->post(route('admin-jurusan.consignments.changes', $consignment), ['items' => []])
        ->assertSessionHasErrors('items');
    $this->post(route('admin-jurusan.consignments.changes', $consignment), ['items' => ['Harga jual'], 'message' => 'Turunkan.'])
        ->assertSessionHasNoErrors();
    expect($consignment->refresh()->statusLabel())->toBe('Perubahan diminta');

    $this->actingAs(User::factory()->create(['role' => UserRole::Seller]))
        ->post(route('seller.consignments.resubmit', $consignment), ['requested_quantity' => 5])->assertForbidden();
    $this->actingAs($consignment->seller)
        ->get(route('seller.consignments.index'))
        ->assertInertia(fn ($page) => $page->where('consignments.0.change_request.message', 'Turunkan.'));
    $this->post(route('seller.consignments.resubmit', $consignment), ['requested_quantity' => 12, 'note' => 'Sudah.'])
        ->assertSessionHasNoErrors();

    expect($consignment->refresh()->requested_quantity)->toBe(12)
        ->and($consignment->change_request)->toBeNull();
    $this->post(route('seller.consignments.resubmit', $consignment), ['requested_quantity' => 1])->assertSessionHasErrors();
});

test('the admin reminds the officer about the report', function () {
    $this->actingAs($this->admin)->post(route('admin-jurusan.reports.remind'), ['message' => 'Tolong kirim laporan.']);

    expect(Notification::query()->where('user_id', $this->picket->id)->sole()->description)->toBe('Tolong kirim laporan.');
});

test('closing the semester ends agreements, pays sellers, and frees the officer', function () {
    $super = User::factory()->create(['role' => UserRole::Admin]);
    $pending = departmentConsignment($this->unit);
    $shelf = departmentConsignment($this->unit, [
        'status' => UpJurusanConsignmentStatus::Received, 'received_quantity' => 10, 'commission_rate' => 10,
    ]);

    $this->actingAs($this->picket)->post(route('picket.up-jurusan.sales.store'), [
        'items' => [['id' => $shelf->id, 'source' => 'consignment', 'quantity' => 2]],
    ])->assertSessionHasNoErrors();

    $this->actingAs($this->admin);
    $this->getJson(route('admin-jurusan.semester.show'))->assertJson([
        'agreements' => 2, 'unpaid' => 18000, 'pending_reports' => 1, 'transactions' => 1,
    ]);
    $this->post(route('admin-jurusan.semester.close'), ['confirm' => 'ya'])->assertSessionHasErrors('confirm');
    $this->post(route('admin-jurusan.semester.close'), ['confirm' => 'TUTUP'])->assertSessionHasErrors('confirm');

    UpJurusanDailyReport::query()->create([
        'up_jurusan_id' => $this->unit->id, 'user_id' => $this->picket->id, 'report_date' => now()->toDateString(),
        'total_sold' => 2, 'total_revenue' => 20000, 'submitted_at' => now(),
    ]);
    $this->travel(1)->minutes();
    $this->post(route('admin-jurusan.semester.close'), ['confirm' => 'TUTUP'])->assertSessionHasNoErrors();

    $semester = UpJurusanSemester::query()->sole();
    expect($semester->summary['unpaid'])->toBe(18000)
        ->and($pending->refresh()->status)->toBe(UpJurusanConsignmentStatus::Rejected)
        ->and($shelf->refresh()->status)->toBe(UpJurusanConsignmentStatus::Completed)
        ->and($shelf->received_quantity)->toBe(2)
        ->and($this->picket->refresh()->up_jurusan_id)->toBeNull()
        ->and($this->unit->refresh()->isSalesPaused())->toBeTrue()
        ->and(DB::table('up_jurusan_payouts')->sum('amount'))->toEqual(18000)
        ->and(Notification::query()->where('role', 'admin')->orWhere('user_id', $super->id)->exists())->toBeTrue();

    $this->get(route('admin-jurusan.semester.download', $semester))->assertOk()->assertDownload();
    $this->get(route('admin-jurusan.reports.index'))->assertOk();
    $this->get(route('admin-jurusan.activity-log.index', ['range' => 'all']))
        ->assertInertia(fn ($page) => $page->where('counts.sale', 0));
});

test('a semester with running orders can not be closed', function () {
    OrderItem::factory()->create(['product_id' => departmentProduct($this->unit)->id, 'status' => OrderItemStatus::Pending]);

    $this->actingAs($this->admin)->post(route('admin-jurusan.semester.close'), ['confirm' => 'TUTUP'])
        ->assertSessionHasErrors('confirm');
});
