<?php

use App\Enums\OrderItemStatus;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\Major;
use App\Models\MajorGroup;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Position;
use App\Models\Product;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\SellerApplication;
use App\Models\User;
use App\Support\AcademicYear;
use App\Support\DeliveryFeeSettings;
use App\Support\DeliveryZones;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->admin = User::factory()->create(['role' => UserRole::Admin]);
});

function sellerApplication(array $attributes = []): SellerApplication
{
    return SellerApplication::query()->create([
        'user_id' => User::factory()->create(['role' => UserRole::Buyer])->id,
        'store_name' => 'Toko Contoh', 'phone' => '081234567890', 'product_plan' => 'Makanan ringan',
        'status' => SellerApplication::PENDING,
        ...$attributes,
    ]);
}

test('an admin asks an applicant for documents and can read them', function () {
    Storage::fake('local');
    $application = sellerApplication();
    $applicant = $application->user;

    $this->actingAs($this->admin);
    $this->post(route('admin.seller-applications.documents.request', $application), ['items' => []])->assertSessionHasErrors('items');
    $this->post(route('admin.seller-applications.documents.request', $application), [
        'items' => ['Surat dari guru pembimbing', 'Kartu pelajar'],
        'message' => 'Foto yang jelas ya.',
        'deadline' => now('Asia/Jakarta')->addDays(3)->toDateString(),
    ])->assertSessionHasNoErrors();

    expect(Notification::query()->where('user_id', $applicant->id)->sole()->title)->toContain('dokumen');
    $this->get(route('admin.seller-applications.index'))
        ->assertInertia(fn ($page) => $page->where('counts', ['new' => 0, 'documents' => 1])->has('sellerApplications.data', 0));
    $this->get(route('admin.seller-applications.index', ['tab' => 'documents']))
        ->assertInertia(fn ($page) => $page->has('sellerApplications.data', 1));

    $this->actingAs($applicant);
    $this->post(route('seller-application.documents.store', $application), [
        'documents' => [UploadedFile::fake()->image('surat.jpg')],
    ])->assertSessionHasErrors('documents.1');
    $this->post(route('seller-application.documents.store', $application), [
        'documents' => [UploadedFile::fake()->image('surat.jpg'), UploadedFile::fake()->create('kartu.exe', 10)],
    ])->assertSessionHasErrors('documents.1');
    $this->post(route('seller-application.documents.store', $application), [
        'documents' => [UploadedFile::fake()->image('surat.jpg'), UploadedFile::fake()->create('kartu.pdf', 10, 'application/pdf')],
    ])->assertSessionHasNoErrors();

    $application->refresh();
    expect($application->document_request)->toBeNull()
        ->and(array_column($application->documents, 'label'))->toBe(['Surat dari guru pembimbing', 'Kartu pelajar'])
        ->and(Notification::query()->where('user_id', $this->admin->id)->exists())->toBeTrue();
    Storage::disk('local')->assertExists($application->documents[0]['path']);

    $url = route('seller-application.documents.show', [$application, 0]);
    $this->get($url)->assertOk();
    $this->actingAs($this->admin)->get($url)->assertOk();
    $this->get(route('seller-application.documents.show', [$application, 9]))->assertNotFound();
    $this->actingAs(User::factory()->create())->get($url)->assertForbidden();
    $this->get(route('admin.seller-applications.index'))->assertForbidden();
});

test('only the applicant uploads, and only while the application is open', function () {
    Storage::fake('local');
    $application = sellerApplication(['document_request' => ['items' => ['Kartu pelajar'], 'message' => null, 'deadline' => null, 'asked_at' => now()->toIso8601String()]]);
    $files = fn (): array => ['documents' => [UploadedFile::fake()->image('kartu.jpg')]];

    $this->actingAs(User::factory()->create(['role' => UserRole::Buyer]))
        ->post(route('seller-application.documents.store', $application), $files())->assertForbidden();

    $application->update(['status' => SellerApplication::REJECTED]);
    $this->actingAs($application->user)
        ->post(route('seller-application.documents.store', $application), $files())->assertSessionHasErrors('application');
    expect(Storage::disk('local')->allFiles())->toBe([]);

    $this->actingAs($this->admin)->post(route('admin.seller-applications.documents.request', $application), ['items' => ['Kartu pelajar']])
        ->assertSessionHasErrors('application');
});

test('admins manage delivery zones', function () {
    $zone = ['name' => 'Gedung A', 'covers' => 'Kelas X', 'fee' => 2000, 'eta' => '10 menit', 'breaks_only' => true, 'tiered' => false];

    $this->actingAs($this->admin);
    $this->post(route('admin.settings.delivery-zones.store'), $zone)->assertSessionHasNoErrors();
    $this->post(route('admin.settings.delivery-zones.store'), [...$zone, 'name' => 'gedung a'])->assertSessionHasErrors('name');

    $id = DeliveryZones::all()[0]['id'];
    $this->put(route('admin.settings.delivery-zones.update', $id), [...$zone, 'fee' => 3000])->assertSessionHasNoErrors();
    expect(DeliveryZones::active()[0]['fee'])->toBe(3000);

    $this->patch(route('admin.settings.delivery-zones.toggle', $id), ['active' => false])->assertSessionHasNoErrors();
    expect(DeliveryZones::active())->toBe([]);
    $this->patch(route('admin.settings.delivery-zones.toggle', 'nope'), ['active' => false])->assertNotFound();

    $this->delete(route('admin.settings.delivery-zones.destroy', $id));
    expect(DeliveryZones::all())->toBe([]);
    $this->actingAs(User::factory()->create())->post(route('admin.settings.delivery-zones.store'), $zone)->assertForbidden();
});

test('a tiered zone only gets cheaper as the buyer spends more', function () {
    DeliveryFeeSettings::updateTiers([['min_spend' => 0, 'fee' => 0], ['min_spend' => 20000, 'fee' => 1000], ['min_spend' => 50000, 'fee' => 9000]]);
    $zone = ['id' => 'a', 'name' => 'A', 'covers' => null, 'fee' => 3000, 'eta' => null, 'breaks_only' => false, 'tiered' => true, 'active' => true];

    expect(DeliveryZones::fee($zone, 10000))->toBe(['fee' => 3000, 'min_spend' => null])
        ->and(DeliveryZones::fee($zone, 20000))->toBe(['fee' => 1000, 'min_spend' => 20000])
        ->and(DeliveryZones::fee($zone, 50000)['fee'])->toBe(3000)
        ->and(DeliveryZones::fee([...$zone, 'tiered' => false], 20000)['fee'])->toBe(3000);
});

test('buyers choose a zone for deliveries and pay its fee', function () {
    DeliveryZones::save([
        ['id' => 'zone-a', 'name' => 'Gedung A', 'covers' => null, 'fee' => 2500, 'eta' => null, 'breaks_only' => true, 'tiered' => false, 'active' => true],
        ['id' => 'zone-b', 'name' => 'Gedung B', 'covers' => null, 'fee' => 1000, 'eta' => null, 'breaks_only' => false, 'tiered' => false, 'active' => false],
    ]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $product = Product::factory()->create(['status' => ProductStatus::Approved, 'stock' => 5, 'price' => 10000]);
    CartItem::query()->create(['user_id' => $buyer->id, 'product_id' => $product->id, 'quantity' => 1]);

    $this->actingAs($buyer);
    $this->get(route('checkout.confirm'))->assertInertia(fn ($page) => $page->has('summary.delivery_zones', 1));
    $order = ['pickup_method' => 'delivery', 'pickup_location' => 'X PPLG 1'];
    $this->post(route('checkout'), $order)->assertSessionHasErrors('delivery_zone_id');
    $this->post(route('checkout'), [...$order, 'delivery_zone_id' => 'zone-b'])->assertSessionHasErrors('delivery_zone_id');
    $this->post(route('checkout'), [...$order, 'delivery_zone_id' => 'zone-a'])->assertSessionHasNoErrors();

    $saved = Order::query()->sole();
    expect($saved->delivery_fee)->toBe(2500)
        ->and($saved->total_price)->toBe(12500)
        ->and($saved->pickup_location)->toBe('Gedung A · X PPLG 1 (saat istirahat)');
});

/** @return array<string, SchoolClass> */
function schoolClasses(): array
{
    $group = MajorGroup::query()->firstOrCreate(['code' => 'G1'], ['name' => 'Grup 1']);
    $major = fn (string $code, int $min, int $max): Major => Major::query()->firstOrCreate(
        ['code' => $code], ['major_group_id' => $group->id, 'name' => $code, 'grade_min' => $min, 'grade_max' => $max],
    );
    $class = fn (Major $owner, int $grade, string $name): SchoolClass => SchoolClass::query()->firstOrCreate(
        ['major_id' => $owner->id, 'grade_level' => $grade, 'section' => 1], ['name' => $name],
    );

    return [
        'x' => $class($major('T10', 10, 10), 10, 'X T10 1'),
        'xi_a' => $class($major('T11A', 11, 12), 11, 'XI T11A 1'),
        'xi_b' => $class($major('T11B', 11, 12), 11, 'XI T11B 1'),
        'xii' => $class($major('T11A', 11, 12), 12, 'XII T11A 1'),
    ];
}

function student(SchoolClass $class, UserRole $role = UserRole::Buyer): SchoolMember
{
    $position = Position::query()->firstOrCreate(['code' => Position::STUDENT], ['name' => 'Siswa']);
    $user = User::factory()->create(['role' => $role]);
    $user->forceFill(['position_id' => $position->id, 'class_id' => $class->id])->save();
    $member = new SchoolMember([
        'position_id' => $position->id, 'identity_number' => (string) fake()->unique()->numberBetween(1000000), 'name' => $user->name, 'class_id' => $class->id,
    ]);
    $member->user_id = $user->id;
    $member->save();

    return $member;
}

test('resetting the school year moves classes up and graduates the last grade', function () {
    $classes = schoolClasses();
    $tenth = student($classes['x']);
    $eleventh = student($classes['xi_a']);
    $twelfth = student($classes['xii'], UserRole::Seller);
    $unlisted = User::factory()->create(['role' => UserRole::Buyer]);
    $unlisted->forceFill(['position_id' => $tenth->position_id, 'class_id' => $classes['xii']->id])->save();
    $product = Product::factory()->create(['seller_id' => $twelfth->user_id, 'status' => ProductStatus::Approved, 'stock' => 3]);

    $this->actingAs($this->admin);
    $plan = $this->getJson(route('admin.academic-year.show'))->assertOk()
        ->assertJson(['promoted' => 2, 'graduates' => 2, 'stores' => 1, 'busy' => 0, 'blocked' => null])
        ->json();
    $this->get(route('admin.academic-year.backup'))->assertOk()->assertDownload();

    // Grade X leads to two majors, so the admin has to choose.
    $reset = fn (array $data) => $this->post(route('admin.academic-year.reset'), $data);
    $reset(['confirm' => 'reset'])->assertSessionHasErrors('confirm');
    $reset(['confirm' => 'RESET'])->assertSessionHasErrors('confirm');
    $reset(['confirm' => 'RESET', 'targets' => [$classes['x']->id => $classes['xii']->id]])->assertSessionHasErrors('confirm');
    expect($twelfth->refresh()->graduated_at)->toBeNull();

    $reset(['confirm' => 'RESET', 'targets' => [$classes['x']->id => $classes['xi_b']->id]])->assertSessionHasNoErrors();

    expect($tenth->refresh()->class_id)->toBe($classes['xi_b']->id)
        ->and($tenth->user->class_id)->toBe($classes['xi_b']->id)
        ->and($eleventh->refresh()->class_id)->toBe($classes['xii']->id)
        ->and($eleventh->user->isExpired())->toBeFalse()
        ->and($twelfth->refresh()->graduated_at)->not->toBeNull()
        ->and($twelfth->user->isExpired())->toBeTrue()
        ->and($unlisted->refresh()->isExpired())->toBeTrue()
        ->and(Product::applyStorefrontVisibility(Product::query())->whereKey($product->id)->exists())->toBeFalse()
        ->and(AcademicYear::plan()['from'])->toBe($plan['to']);

    // A second press must not move everyone again.
    $reset(['confirm' => 'RESET'])->assertSessionHasErrors('confirm');
    expect($eleventh->refresh()->class_id)->toBe($classes['xii']->id);
});

test('the school year waits for graduates with running orders', function () {
    $seller = student(schoolClasses()['xii'], UserRole::Seller);
    $product = Product::factory()->create(['seller_id' => $seller->user_id, 'status' => ProductStatus::Approved]);
    OrderItem::factory()->create(['product_id' => $product->id, 'status' => OrderItemStatus::Pending]);

    $this->actingAs($this->admin);
    $this->getJson(route('admin.academic-year.show'))->assertJson(['busy' => 1]);
    $this->post(route('admin.academic-year.reset'), ['confirm' => 'RESET'])->assertSessionHasErrors('confirm');
    expect($seller->refresh()->graduated_at)->toBeNull();

    $this->actingAs(User::factory()->create(['role' => UserRole::AdminJurusan]))
        ->get(route('admin.academic-year.show'))->assertForbidden();
});

test('an admin gives someone a temporary password', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $user = User::factory()->create(['role' => UserRole::Buyer]);

    $this->actingAs($user)->post(route('admin.users.password', $user), ['method' => 'temporary'])->assertForbidden();
    $this->actingAs($admin);
    $this->post(route('admin.users.password', User::factory()->create(['role' => UserRole::Admin])), ['method' => 'temporary'])->assertForbidden();
    $this->post(route('admin.users.password', $admin), ['method' => 'temporary'])->assertForbidden();
    $this->post(route('admin.users.password', $user), ['method' => 'temporary'])->assertSessionHas('temporary_password');

    expect(Hash::check(session('temporary_password'), $user->refresh()->password))->toBeTrue()
        ->and($user->must_change_password)->toBeTrue();
});
