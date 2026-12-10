<?php

use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanDailyReport;
use App\Models\UpJurusanPosSale;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('admin jurusan can create an up jurusan', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.up-jurusan.store'), [
            'name' => 'UP RPL',
            'description' => 'Unit produksi jurusan RPL.',
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.index'));

    $this->assertDatabaseHas('up_jurusans', [
        'admin_jurusan_id' => $adminJurusan->id,
        'name' => 'UP RPL',
        'description' => 'Unit produksi jurusan RPL.',
    ]);
});

test('admin jurusan cannot create more than one up jurusan', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);

    $this->actingAs($adminJurusan)
        ->from(route('admin-jurusan.up-jurusan.index'))
        ->post(route('admin-jurusan.up-jurusan.store'), [
            'name' => 'UP Kedua',
            'description' => 'Tidak boleh dibuat.',
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.index'))
        ->assertSessionHasErrors('up_jurusan');

    expect(UpJurusan::query()->where('admin_jurusan_id', $adminJurusan->id)->count())->toBe(1);
});

test('admin jurusan can assign picket officer to own up jurusan', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $picket = User::factory()->create(['role' => UserRole::PicketOfficer]);

    $this->actingAs($adminJurusan)
        ->from(route('admin-jurusan.up-jurusan.index'))
        ->post(route('admin-jurusan.up-jurusan.assign-picket', $upJurusan), [
            'picket_id' => $picket->id,
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.index'));

    $this->assertDatabaseHas('users', [
        'id' => $picket->id,
        'up_jurusan_id' => $upJurusan->id,
    ]);
});

test('unassigned picket officer is redirected to assignment notice before accessing picket area', function () {
    $picket = User::factory()->create(['role' => UserRole::PicketOfficer]);

    $this->actingAs($picket)
        ->get(route('picket.dashboard'))
        ->assertRedirect(route('picket.unassigned'));

    $this->actingAs($picket)
        ->get(route('picket.unassigned'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/unassigned'),
        );
});

test('assigned picket officer is redirected away from assignment notice', function () {
    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);

    $this->actingAs($picket)
        ->get(route('picket.unassigned'))
        ->assertRedirect(route('picket.dashboard'));
});

test('admin jurusan can create only one picket officer for own up jurusan', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.picket-officer.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin-jurusan/picket-officer/create')
            ->where('upJurusan.id', $upJurusan->id)
            ->has('upJurusan.picket_officers', 0),
        );

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.up-jurusan.pickets.store', $upJurusan), [
            'name' => 'Picket RPL',
            'email' => 'picket-rpl@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ])
        ->assertRedirect(route('admin-jurusan.picket-officer.create'));

    $this->assertDatabaseHas('users', [
        'name' => 'Picket RPL',
        'email' => 'picket-rpl@example.com',
        'role' => UserRole::PicketOfficer->value,
        'up_jurusan_id' => $upJurusan->id,
    ]);

    $this->actingAs($adminJurusan)
        ->from(route('admin-jurusan.picket-officer.create'))
        ->post(route('admin-jurusan.up-jurusan.pickets.store', $upJurusan), [
            'name' => 'Picket Kedua',
            'email' => 'picket-kedua@example.com',
            'password' => 'password',
            'password_confirmation' => 'password',
        ])
        ->assertRedirect(route('admin-jurusan.picket-officer.create'))
        ->assertSessionHasErrors('email');

    expect(User::query()
        ->where('role', UserRole::PicketOfficer)
        ->where('up_jurusan_id', $upJurusan->id)
        ->count())->toBe(1);
});

test('admin jurusan can create product owned by own up jurusan', function () {
    Storage::fake('r2');

    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $category = Category::factory()->create();

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.products.store'), [
            'up_jurusan_id' => $upJurusan->id,
            'category_id' => $category->id,
            'name' => 'Produk Jurusan RPL',
            'description' => 'Produk resmi milik UP jurusan RPL.',
            'price' => 10000,
            'stock' => 5,
            'image' => UploadedFile::fake()->image('produk.jpg'),
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.index'));

    $product = Product::query()->where('up_jurusan_id', $upJurusan->id)->firstOrFail();

    expect($product->image)->not->toBeNull();
    Storage::disk('r2')->assertExists($product->image);

    $this->assertDatabaseHas('products', [
        'seller_id' => null,
        'up_jurusan_id' => $upJurusan->id,
        'category_id' => $category->id,
        'name' => 'Produk Jurusan RPL',
        'stock' => 5,
        'status' => ProductStatus::Approved->value,
    ]);
});

test('admin jurusan product image is required', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $category = Category::factory()->create();

    $this->actingAs($adminJurusan)
        ->from(route('admin-jurusan.up-jurusan.index'))
        ->post(route('admin-jurusan.products.store'), [
            'up_jurusan_id' => $upJurusan->id,
            'category_id' => $category->id,
            'name' => 'Produk Tanpa Gambar',
            'description' => 'Produk resmi milik UP jurusan tanpa gambar.',
            'price' => 10000,
            'stock' => 5,
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.index'))
        ->assertSessionHasErrors('image');

    $this->assertDatabaseMissing('products', [
        'name' => 'Produk Tanpa Gambar',
    ]);
});

test('admin jurusan product rejects an invalid image', function () {
    Storage::fake('r2');

    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $category = Category::factory()->create();

    $this->actingAs($adminJurusan)
        ->from(route('admin-jurusan.up-jurusan.index'))
        ->post(route('admin-jurusan.products.store'), [
            'up_jurusan_id' => $upJurusan->id,
            'category_id' => $category->id,
            'name' => 'Produk Gambar Invalid',
            'description' => 'Produk resmi milik UP jurusan dengan gambar invalid.',
            'price' => 10000,
            'stock' => 5,
            'image' => UploadedFile::fake()->create('dokumen.pdf', 100, 'application/pdf'),
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.index'))
        ->assertSessionHasErrors('image');

    $this->assertDatabaseMissing('products', [
        'name' => 'Produk Gambar Invalid',
    ]);
});

test('admin jurusan product accepts discount original price with validation', function () {
    Storage::fake('r2');

    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $category = Category::factory()->create();

    // Valid discount persists.
    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.products.store'), [
            'up_jurusan_id' => $upJurusan->id,
            'category_id' => $category->id,
            'name' => 'Gantungan Kunci UP',
            'description' => 'Gantungan kunci resmi produksi UP jurusan.',
            'price' => 8000,
            'original_price' => 12000,
            'stock' => 10,
            'image' => UploadedFile::fake()->image('gantungan.jpg'),
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.index'));

    $this->assertDatabaseHas('products', [
        'name' => 'Gantungan Kunci UP',
        'price' => 8000,
        'original_price' => 12000,
    ]);

    // A discount at or below the selling price is rejected.
    $this->actingAs($adminJurusan)
        ->from(route('admin-jurusan.up-jurusan.index'))
        ->post(route('admin-jurusan.products.store'), [
            'up_jurusan_id' => $upJurusan->id,
            'category_id' => $category->id,
            'name' => 'Stiker UP',
            'description' => 'Stiker resmi produksi UP jurusan.',
            'price' => 5000,
            'original_price' => 5000,
            'stock' => 10,
            'image' => UploadedFile::fake()->image('stiker.jpg'),
        ])
        ->assertRedirect(route('admin-jurusan.up-jurusan.index'))
        ->assertSessionHasErrors('original_price');

    $this->assertDatabaseMissing('products', [
        'name' => 'Stiker UP',
    ]);
});

test('admin jurusan sees only own up jurusan products on management page', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $ownUp = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id, 'name' => 'UP RPL']);
    $otherUp = UpJurusan::factory()->create(['name' => 'UP DKV']);
    $category = Category::factory()->create(['name' => 'Merchandise']);
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    Product::factory()->approved()->create([
        'seller_id' => null,
        'up_jurusan_id' => $ownUp->id,
        'category_id' => $category->id,
        'name' => 'Kaos RPL',
        'price' => 75000,
        'stock' => 10,
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);
    Product::factory()->approved()->create([
        'seller_id' => null,
        'up_jurusan_id' => $otherUp->id,
        'category_id' => $category->id,
        'name' => 'Kaos DKV',
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);
    $sellerProduct = Product::factory()->for($seller, 'seller')->approved()->create([
        'up_jurusan_id' => null,
        'category_id' => $category->id,
        'name' => 'Risol Mayo Titipan',
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);
    UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $sellerProduct->id,
        'up_jurusan_id' => $ownUp->id,
    ]);

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.up-jurusan.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin-jurusan/up-jurusan/index')
            ->has('upJurusans', 1)
            ->where('upJurusans.0.name', 'UP RPL')
            ->has('upJurusans.0.products', 1)
            ->where('upJurusans.0.products.0.name', 'Kaos RPL')
            ->where('upJurusans.0.products.0.category_name', 'Merchandise')
            ->where('upJurusans.0.products.0.stock', 10)
            ->where('upJurusans.0.products.0.price', 75000),
        );
});

test('admin jurusan cannot create product for another up jurusan', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $otherUpJurusan = UpJurusan::factory()->create();
    $category = Category::factory()->create();

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.products.store'), [
            'up_jurusan_id' => $otherUpJurusan->id,
            'category_id' => $category->id,
            'name' => 'Produk Jurusan RPL',
            'description' => 'Produk resmi milik UP jurusan RPL.',
            'price' => 10000,
            'stock' => 5,
            'image' => UploadedFile::fake()->image('produk.jpg'),
        ])
        ->assertForbidden();
});

test('admin jurusan cannot assign picket officer to another admin jurusan up', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $otherUpJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create(['role' => UserRole::PicketOfficer]);

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.up-jurusan.assign-picket', $otherUpJurusan), [
            'picket_id' => $picket->id,
        ])
        ->assertForbidden();
});

test('admin jurusan can view scoped dashboard summary', function () {
    $this->travelTo('2026-06-25 12:00:00');

    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $ownUp = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $otherUp = UpJurusan::factory()->create();

    $oldestPending = UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $ownUp->id,
        'requested_quantity' => 10,
        'received_quantity' => 0,
        'sold_quantity' => 0,
        'status' => UpJurusanConsignmentStatus::PendingApproval,
        'created_at' => '2026-06-20 09:00:00',
    ]);
    $received = UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $ownUp->id,
        'requested_quantity' => 8,
        'received_quantity' => 5,
        'sold_quantity' => 2,
        'status' => UpJurusanConsignmentStatus::Received,
        'created_at' => '2026-06-25 10:00:00',
    ]);
    $newerPending = UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $ownUp->id,
        'requested_quantity' => 6,
        'received_quantity' => 0,
        'sold_quantity' => 0,
        'status' => UpJurusanConsignmentStatus::PendingApproval,
        'created_at' => '2026-06-24 09:00:00',
    ]);
    UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $otherUp->id,
        'requested_quantity' => 99,
        'received_quantity' => 99,
        'sold_quantity' => 0,
        'status' => UpJurusanConsignmentStatus::PendingApproval,
    ]);
    $dashboardProduct = Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $ownUp->id,
        'status' => ProductStatus::Approved,
        'stock' => 10,
        'price' => 15000,
    ]);
    UpJurusanStockMovement::query()->create([
        'up_jurusan_consignment_id' => null,
        'product_id' => $dashboardProduct->id,
        'user_id' => User::factory()->create()->id,
        'type' => 'out',
        'source' => 'pos_sale',
        'quantity' => 3,
        'unit_price' => 15000,
        'gross_amount' => 45_000,
        'commission_amount' => 45_000,
        'seller_amount' => 0,
    ]);

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin-jurusan/dashboard')
            ->where('dashboard.today_sales', 45_000)
            ->where('dashboard.pending_requests', 2)
            ->where('dashboard.awaiting_receive', 0)
            ->where('dashboard.report_status.code', 'no_picket')
            ->where('dashboard.recent_requests.0.id', $oldestPending->id)
            ->where('dashboard.recent_requests.1.id', $newerPending->id)
            ->where('dashboard.recent_requests.2.id', $received->id)
            ->missing('dashboard.sales_trend_data')
            ->missing('dashboard.status_distribution')
            ->missing('dashboard.stock_distribution'),
        );
});

test('admin jurusan dashboard reports submitted daily report state', function () {
    $this->travelTo('2026-06-25 12:00:00');

    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    UpJurusanDailyReport::query()->create([
        'up_jurusan_id' => $upJurusan->id,
        'user_id' => $picket->id,
        'report_date' => '2026-06-25',
        'total_sold' => 2,
        'total_revenue' => 10_000,
        'submitted_at' => '2026-06-25 11:00:00',
    ]);

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('dashboard.report_status.code', 'submitted')
            ->where('dashboard.report_status.label', 'Sudah dikirim')
            ->where('dashboard.report_status.picket_name', $picket->name)
            ->where('dashboard.report_status.submitted_at', '2026-06-25T11:00:00+00:00'),
        );
});

test('picket dashboard exposes open and submitted report workflow states', function () {
    $this->travelTo('2026-06-25 12:00:00');

    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);

    $this->actingAs($picket)
        ->get(route('picket.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('daily_report.status.code', 'open')
            ->where('daily_report.status.label', 'Terbuka')
            ->where('daily_report.submitted_at', null),
        );

    UpJurusanDailyReport::query()->create([
        'up_jurusan_id' => $upJurusan->id,
        'user_id' => $picket->id,
        'report_date' => '2026-06-25',
        'total_sold' => 0,
        'total_revenue' => 0,
        'submitted_at' => '2026-06-25 11:00:00',
    ]);

    $this->actingAs($picket)
        ->get(route('picket.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('daily_report.status.code', 'submitted')
            ->where('daily_report.status.label', 'Dikirim')
            ->where('daily_report.submitted_at', '2026-06-25T11:00:00.000000Z'),
        );
});

test('seller can request consignment through product creation', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $upJurusan = UpJurusan::factory()->create();
    $category = Category::factory()->create();

    $this->actingAs($seller)
        ->post(route('seller.products.store'), [
            'name' => 'Risol Mayo',
            'category_id' => $category->id,
            'description' => 'Risol mayo titipan untuk kantin jurusan.',
            'price' => 3000,
            'sales_method' => 'up_jurusan',
            'up_jurusan_id' => $upJurusan->id,
            'requested_quantity' => 6,
        ])
        ->assertRedirect(route('seller.products.index'));

    $this->assertDatabaseHas('up_jurusan_consignments', [
        'seller_id' => $seller->id,
        'up_jurusan_id' => $upJurusan->id,
        'requested_quantity' => 6,
        'received_quantity' => 0,
        'sold_quantity' => 0,
        'status' => 'pending_approval',
    ]);
    $this->assertDatabaseHas('products', [
        'seller_id' => $seller->id,
        'name' => 'Risol Mayo',
        'sales_method' => ProductSalesMethod::UpJurusan->value,
        'status' => ProductStatus::Pending->value,
    ]);
});

test('admin jurusan can approve own up jurusan consignment request', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $product = Product::factory()->create(['status' => ProductStatus::Approved]);
    $consignment = UpJurusanConsignment::factory()->create([
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
        'status' => 'pending_approval',
    ]);

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.consignments.approve', $consignment), [
            'commission_rate' => 10,
        ])
        ->assertRedirect(route('admin-jurusan.consignments.index'));

    $this->assertDatabaseHas('up_jurusan_consignments', [
        'id' => $consignment->id,
        'status' => 'approved',
        'commission_rate' => 10,
    ]);
    $this->assertDatabaseHas('products', [
        'id' => $product->id,
        'status' => ProductStatus::Approved->value,
    ]);
});

test('admin jurusan rejection marks seller product as rejected', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $product = Product::factory()->create(['status' => ProductStatus::Pending]);
    $consignment = UpJurusanConsignment::factory()->create([
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
        'status' => UpJurusanConsignmentStatus::PendingApproval,
    ]);

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.consignments.reject', $consignment), [
            'rejection_reason' => 'Produk belum sesuai standar UP Jurusan.',
        ])
        ->assertRedirect(route('admin-jurusan.consignments.index'));

    $this->assertDatabaseHas('up_jurusan_consignments', [
        'id' => $consignment->id,
        'status' => UpJurusanConsignmentStatus::Rejected->value,
        'note' => 'Produk belum sesuai standar UP Jurusan.',
    ]);
    $this->assertDatabaseHas('products', [
        'id' => $product->id,
        'status' => ProductStatus::Rejected->value,
        'rejection_reason' => 'Produk belum sesuai standar UP Jurusan.',
    ]);
});

test('admin jurusan can view own consignment request detail', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Seller Kantin']);
    $product = Product::factory()->for($seller, 'seller')->create([
        'name' => 'Risol Mayo',
        'price' => 3000,
        'stock' => 0,
        'description' => 'Risol mayo titipan.',
    ]);
    $consignment = UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
        'requested_quantity' => 12,
        'status' => UpJurusanConsignmentStatus::PendingApproval,
    ]);

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.consignments.show', $consignment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin-jurusan/consignments/show')
            ->where('consignment.id', $consignment->id)
            ->where('consignment.seller.name', 'Seller Kantin')
            ->where('consignment.product.name', 'Risol Mayo')
            ->where('consignment.requested_quantity', 12),
        );
});

test('admin jurusan cannot view another up consignment request detail', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $consignment = UpJurusanConsignment::factory()->create();

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.consignments.show', $consignment))
        ->assertForbidden();
});

test('picket receives physical stock and records sales with commission split', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $product = Product::factory()->create(['price' => 3000, 'stock' => 0]);
    $consignment = UpJurusanConsignment::factory()->create([
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
        'requested_quantity' => 10,
        'received_quantity' => 0,
        'sold_quantity' => 0,
        'commission_rate' => 10,
        'status' => 'approved',
    ]);

    $this->actingAs($picket)
        ->post(route('picket.up-jurusan.consignments.receive', $consignment), [
            'quantity' => 8,
        ])
        ->assertRedirect(route('picket.dashboard'));

    $this->assertDatabaseHas('up_jurusan_consignments', [
        'id' => $consignment->id,
        'received_quantity' => 8,
        'status' => 'received',
    ]);
    $this->assertDatabaseHas('products', [
        'id' => $consignment->product_id,
        'stock' => 0,
    ]);
    $this->assertDatabaseHas('up_jurusan_stock_movements', [
        'up_jurusan_consignment_id' => $consignment->id,
        'user_id' => $picket->id,
        'type' => 'in',
        'quantity' => 8,
    ]);

    $this->actingAs($picket)
        ->post(route('picket.up-jurusan.consignments.release', $consignment), [
            'quantity' => 3,
        ])
        ->assertRedirect(route('picket.pos'));

    $this->assertDatabaseHas('up_jurusan_consignments', [
        'id' => $consignment->id,
        'received_quantity' => 8,
        'sold_quantity' => 3,
        'status' => 'received',
    ]);
    $this->assertDatabaseHas('products', [
        'id' => $consignment->product_id,
        'stock' => 0,
    ]);
    $this->assertDatabaseHas('up_jurusan_stock_movements', [
        'up_jurusan_consignment_id' => $consignment->id,
        'user_id' => $picket->id,
        'type' => 'out',
        'source' => 'pos_sale',
        'quantity' => 3,
        'unit_price' => 3000,
        'gross_amount' => 9000,
        'commission_amount' => 900,
        'seller_amount' => 8100,
    ]);
});

test('picket officer can receive approved consigned stock', function () {
    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $consignment = UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $upJurusan->id,
        'requested_quantity' => 5,
        'received_quantity' => 0,
        'status' => UpJurusanConsignmentStatus::Approved,
    ]);

    $this->actingAs($picket)
        ->post(route('picket.up-jurusan.consignments.receive', $consignment), [
            'quantity' => 3,
        ])
        ->assertRedirect(route('picket.dashboard'));

    $this->assertDatabaseHas('up_jurusan_consignments', [
        'id' => $consignment->id,
        'received_quantity' => 3,
        'status' => UpJurusanConsignmentStatus::Received->value,
    ]);
    $this->assertDatabaseHas('up_jurusan_stock_movements', [
        'up_jurusan_consignment_id' => $consignment->id,
        'user_id' => $picket->id,
        'type' => 'in',
        'quantity' => 3,
    ]);
});

test('admin jurusan records seller payout from consignment earnings', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $consignment = UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'up_jurusan_id' => $upJurusan->id,
    ]);

    DB::table('up_jurusan_stock_movements')->insert([
        'up_jurusan_consignment_id' => $consignment->id,
        'user_id' => $adminJurusan->id,
        'type' => 'out',
        'source' => 'pos_sale',
        'quantity' => 3,
        'unit_price' => 3000,
        'gross_amount' => 9000,
        'commission_amount' => 900,
        'seller_amount' => 8100,
        'created_at' => now(),
        'updated_at' => now(),
    ]);

    $this->actingAs($adminJurusan)
        ->post(route('admin-jurusan.consignments.payout', $consignment), [
            'amount' => 5000,
            'note' => 'Transfer kas UP.',
        ])
        ->assertRedirect(route('admin-jurusan.consignments.show', $consignment));

    $this->assertDatabaseHas('up_jurusan_payouts', [
        'up_jurusan_consignment_id' => $consignment->id,
        'seller_id' => $seller->id,
        'user_id' => $adminJurusan->id,
        'amount' => 5000,
        'note' => 'Transfer kas UP.',
    ]);
});

test('picket release completes consignment when all received stock is sold', function () {
    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $consignment = UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $upJurusan->id,
        'received_quantity' => 8,
        'sold_quantity' => 3,
        'status' => UpJurusanConsignmentStatus::Received,
    ]);

    $this->actingAs($picket)
        ->post(route('picket.up-jurusan.consignments.release', $consignment), [
            'quantity' => 5,
        ])
        ->assertRedirect(route('picket.pos'));

    $this->assertDatabaseHas('up_jurusan_consignments', [
        'id' => $consignment->id,
        'sold_quantity' => 8,
        'status' => 'completed',
    ]);
});

test('picket officer only sees and updates assigned up jurusan consignments', function () {
    $assignedUp = UpJurusan::factory()->create();
    $otherUp = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $assignedUp->id,
    ]);
    $assignedConsignment = UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $assignedUp->id,
        'status' => UpJurusanConsignmentStatus::Approved,
        'received_quantity' => 0,
    ]);
    $otherConsignment = UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $otherUp->id,
        'status' => UpJurusanConsignmentStatus::Approved,
    ]);

    $this->actingAs($picket)
        ->get(route('picket.up-jurusan.consignments.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('consignments', 1)
            ->where('consignments.0.id', $assignedConsignment->id),
        );

    $this->actingAs($picket)
        ->get(route('picket.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/dashboard')
            ->has('consignments', 1)
            ->where('consignments.0.id', $assignedConsignment->id)
            ->where('consignments.0.status.code', UpJurusanConsignmentStatus::Approved->value),
        );

    $this->actingAs($picket)
        ->get(route('picket.receiving'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/receiving')
            ->has('consignments', 1)
            ->where('consignments.0.id', $assignedConsignment->id),
        );

    $this->actingAs($picket)
        ->post(route('picket.up-jurusan.consignments.receive', $otherConsignment), [
            'quantity' => 1,
        ])
        ->assertForbidden();
});

test('picket officer sees pos products and daily sales summary for assigned up jurusan', function () {
    $this->travelTo('2026-06-25 12:00:00');

    $assignedUp = UpJurusan::factory()->create(['name' => 'UP RPL']);
    $otherUp = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $assignedUp->id,
    ]);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Seller RPL']);
    $product = Product::factory()->for($seller, 'seller')->create([
        'name' => 'Risol Mayo',
        'price' => 3000,
        'stock' => 7,
    ]);
    $activeConsignment = UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $assignedUp->id,
        'received_quantity' => 10,
        'sold_quantity' => 3,
        'status' => UpJurusanConsignmentStatus::Received,
    ]);
    UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $assignedUp->id,
        'received_quantity' => 5,
        'sold_quantity' => 5,
        'status' => UpJurusanConsignmentStatus::Completed,
    ]);
    UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $otherUp->id,
        'received_quantity' => 10,
        'sold_quantity' => 0,
        'status' => UpJurusanConsignmentStatus::Received,
    ]);

    $posSaleId = DB::table('up_jurusan_pos_sales')->insertGetId([
        'up_jurusan_id' => $assignedUp->id,
        'user_id' => $picket->id,
        'code' => 'POS-20260625100000-RPL1',
        'total_quantity' => 2,
        'total_amount' => 6000,
        'created_at' => '2026-06-25 10:00:00',
        'updated_at' => '2026-06-25 10:00:00',
    ]);

    DB::table('up_jurusan_stock_movements')->insert([
        [
            'up_jurusan_consignment_id' => $activeConsignment->id,
            'up_jurusan_pos_sale_id' => $posSaleId,
            'user_id' => $picket->id,
            'type' => 'out',
            'source' => 'pos_sale',
            'quantity' => 2,
            'unit_price' => 3000,
            'gross_amount' => 6000,
            'commission_amount' => 600,
            'seller_amount' => 5400,
            'created_at' => '2026-06-25 10:00:00',
            'updated_at' => '2026-06-25 10:00:00',
        ],
        [
            'up_jurusan_consignment_id' => $activeConsignment->id,
            'up_jurusan_pos_sale_id' => null,
            'user_id' => $picket->id,
            'type' => 'in',
            'source' => null,
            'quantity' => 5,
            'unit_price' => 0,
            'gross_amount' => 0,
            'commission_amount' => 0,
            'seller_amount' => 0,
            'created_at' => '2026-06-25 09:00:00',
            'updated_at' => '2026-06-25 09:00:00',
        ],
        [
            'up_jurusan_consignment_id' => $activeConsignment->id,
            'up_jurusan_pos_sale_id' => null,
            'user_id' => $picket->id,
            'type' => 'out',
            'source' => 'pos_sale',
            'quantity' => 9,
            'unit_price' => 3000,
            'gross_amount' => 27000,
            'commission_amount' => 2700,
            'seller_amount' => 24300,
            'created_at' => '2026-06-24 10:00:00',
            'updated_at' => '2026-06-24 10:00:00',
        ],
    ]);

    $this->actingAs($picket)
        ->get(route('picket.up-jurusan.consignments.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/up-jurusan/consignments/index')
            ->where('up_jurusan.name', 'UP RPL')
            ->has('pos_products', 1)
            ->where('pos_products.0.id', $activeConsignment->id)
            ->where('pos_products.0.product_name', 'Risol Mayo')
            ->where('pos_products.0.available_quantity', 7)
            ->where('pos_products.0.price', 3000)
            ->where('daily_report.date', '2026-06-25')
            ->where('daily_report.total_sold', 2)
            ->where('daily_report.total_revenue', 6000)
            ->has('daily_report.items', 1)
            ->where('daily_report.items.0.code', 'POS-20260625100000-RPL1')
            ->where('daily_report.items.0.total_quantity', 2)
            ->where('daily_report.items.0.total_amount', 6000)
            ->where('daily_report.items.0.products.0.product_name', 'Risol Mayo')
            ->where('daily_report.items.0.products.0.quantity', 2)
            ->where('daily_report.items.0.products.0.subtotal', 6000),
        );
});

test('picket officer can record cart sale for assigned up jurusan', function () {
    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $productA = Product::factory()->for($seller, 'seller')->create(['price' => 5000]);
    $productB = Product::factory()->for($seller, 'seller')->create(['price' => 7000]);
    $consignmentA = UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $productA->id,
        'up_jurusan_id' => $upJurusan->id,
        'received_quantity' => 5,
        'sold_quantity' => 1,
        'commission_rate' => 10,
        'status' => UpJurusanConsignmentStatus::Received,
    ]);
    $consignmentB = UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $productB->id,
        'up_jurusan_id' => $upJurusan->id,
        'received_quantity' => 3,
        'sold_quantity' => 0,
        'commission_rate' => 20,
        'status' => UpJurusanConsignmentStatus::Received,
    ]);

    $response = $this->actingAs($picket)
        ->post(route('picket.up-jurusan.sales.store'), [
            'items' => [
                ['id' => $consignmentA->id, 'source' => 'consignment', 'quantity' => 2],
                ['id' => $consignmentB->id, 'source' => 'consignment', 'quantity' => 1],
            ],
        ])
        ->assertRedirect(route('picket.pos'));

    $this->assertDatabaseHas('up_jurusan_consignments', [
        'id' => $consignmentA->id,
        'sold_quantity' => 3,
    ]);
    $this->assertDatabaseHas('up_jurusan_consignments', [
        'id' => $consignmentB->id,
        'sold_quantity' => 1,
    ]);
    $sale = UpJurusanPosSale::query()->where('up_jurusan_id', $upJurusan->id)->firstOrFail();

    expect($sale->code)->toStartWith('TRX-');
    $response->assertSessionHas('receipt_url', route('picket.pos.receipt', $sale, absolute: false));

    $this->assertDatabaseHas('up_jurusan_pos_sales', [
        'up_jurusan_id' => $upJurusan->id,
        'user_id' => $picket->id,
        'total_quantity' => 3,
        'total_amount' => 17000,
    ]);
    $this->assertDatabaseHas('up_jurusan_stock_movements', [
        'up_jurusan_consignment_id' => $consignmentA->id,
        'user_id' => $picket->id,
        'type' => 'out',
        'source' => 'pos_sale',
        'quantity' => 2,
        'gross_amount' => 10000,
        'commission_amount' => 1000,
        'seller_amount' => 9000,
    ]);
    $this->assertDatabaseHas('up_jurusan_stock_movements', [
        'up_jurusan_consignment_id' => $consignmentB->id,
        'user_id' => $picket->id,
        'type' => 'out',
        'source' => 'pos_sale',
        'quantity' => 1,
        'gross_amount' => 7000,
        'commission_amount' => 1400,
        'seller_amount' => 5600,
    ]);

    $this->actingAs($picket)
        ->get(route('picket.pos.receipt', $sale))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('picket/receipt')
            ->where('sale.code', $sale->code)
            ->where('sale.up_jurusan.name', $upJurusan->name)
            ->where('sale.picket.name', $picket->name)
            ->where('sale.total_quantity', 3)
            ->where('sale.total_amount', 17000)
            ->has('sale.items', 2),
        );
});

test('picket officer can sell up jurusan owned products through pos', function () {
    $upJurusan = UpJurusan::factory()->create(['name' => 'UP RPL']);
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $product = Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $upJurusan->id,
        'name' => 'Kaos RPL',
        'price' => 50000,
        'stock' => 4,
        'sales_method' => ProductSalesMethod::UpJurusan,
        'status' => ProductStatus::Approved,
    ]);

    $this->actingAs($picket)
        ->get(route('picket.pos'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('pos_products', 1)
            ->where('pos_products.0.id', $product->id)
            ->where('pos_products.0.source', 'product')
            ->where('pos_products.0.product_name', 'Kaos RPL')
            ->where('pos_products.0.available_quantity', 4),
        );

    $this->actingAs($picket)
        ->post(route('picket.up-jurusan.sales.store'), [
            'items' => [
                ['id' => $product->id, 'source' => 'product', 'quantity' => 2],
            ],
        ])
        ->assertRedirect(route('picket.pos'));

    $this->assertDatabaseHas('products', [
        'id' => $product->id,
        'stock' => 2,
    ]);
    $this->assertDatabaseHas('up_jurusan_pos_sales', [
        'up_jurusan_id' => $upJurusan->id,
        'user_id' => $picket->id,
        'total_quantity' => 2,
        'total_amount' => 100000,
    ]);
    $this->assertDatabaseHas('up_jurusan_stock_movements', [
        'up_jurusan_consignment_id' => null,
        'product_id' => $product->id,
        'user_id' => $picket->id,
        'type' => 'out',
        'source' => 'pos_sale',
        'quantity' => 2,
        'gross_amount' => 100000,
        'commission_amount' => 100000,
        'seller_amount' => 0,
    ]);
});

test('picket officer cannot record pos sale after daily report is submitted', function () {
    $this->travelTo('2026-06-25 13:00:00');

    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $consignment = UpJurusanConsignment::factory()->create([
        'up_jurusan_id' => $upJurusan->id,
        'received_quantity' => 5,
        'sold_quantity' => 1,
        'status' => UpJurusanConsignmentStatus::Received,
    ]);
    UpJurusanDailyReport::query()->create([
        'up_jurusan_id' => $upJurusan->id,
        'user_id' => $picket->id,
        'report_date' => '2026-06-25',
        'total_sold' => 2,
        'total_revenue' => 6000,
        'submitted_at' => now(),
    ]);

    $this->actingAs($picket)
        ->from(route('picket.pos'))
        ->post(route('picket.up-jurusan.sales.store'), [
            'items' => [
                ['id' => $consignment->id, 'source' => 'consignment', 'quantity' => 1],
            ],
        ])
        ->assertRedirect(route('picket.pos'))
        ->assertSessionHasErrors('report');

    expect(UpJurusanPosSale::query()->where('up_jurusan_id', $upJurusan->id)->count())->toBe(0);
    expect($consignment->fresh()->sold_quantity)->toBe(1);
});

test('picket officer can update assigned up jurusan order item status', function () {
    $upJurusan = UpJurusan::factory()->create();
    $otherUpJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->create([
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);
    UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $order = Order::factory()->create(['user_id' => $buyer->id]);
    $orderItem = OrderItem::factory()->create([
        'order_id' => $order->id,
        'product_id' => $product->id,
        'status' => OrderItemStatus::Pending,
        'payment_status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($picket)
        ->put(route('picket.orders.update-status', $orderItem), [
            'status' => OrderItemStatus::Packed->value,
        ])
        ->assertRedirect(route('picket.orders'));

    expect($orderItem->fresh()->status)->toBe(OrderItemStatus::Packed);

    $picket->forceFill(['up_jurusan_id' => $otherUpJurusan->id])->save();

    $this->actingAs($picket)
        ->put(route('picket.orders.update-status', $orderItem), [
            'status' => OrderItemStatus::Sent->value,
        ])
        ->assertForbidden();
});

test('picket officer can confirm cash payment for assigned up jurusan order item', function () {
    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->create([
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);
    UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $order = Order::factory()->create([
        'payment_status' => PaymentStatus::Unpaid,
    ]);
    $orderItem = OrderItem::factory()->create([
        'order_id' => $order->id,
        'product_id' => $product->id,
        'payment_status' => PaymentStatus::Unpaid,
    ]);

    $this->actingAs($picket)
        ->from(route('picket.orders'))
        ->post(route('picket.orders.payment.approve', $orderItem))
        ->assertRedirect(route('picket.orders'));

    $orderItem->refresh();
    $order->refresh();

    expect($orderItem->payment_status)->toBe(PaymentStatus::Paid)
        ->and($orderItem->payment_confirmed_by)->toBe($picket->id)
        ->and($orderItem->payment_confirmed_at)->not->toBeNull()
        ->and($order->payment_status)->toBe(PaymentStatus::Paid);
});

test('picket officer cannot update assigned up jurusan order item status from sent to completed', function () {
    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->create([
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);
    UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $order = Order::factory()->create(['user_id' => $buyer->id]);
    $orderItem = OrderItem::factory()->create([
        'order_id' => $order->id,
        'product_id' => $product->id,
        'status' => OrderItemStatus::Sent,
        'payment_status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($picket)
        ->put(route('picket.orders.update-status', $orderItem), [
            'status' => OrderItemStatus::Completed->value,
        ])
        ->assertSessionHasErrors('status');

    expect($orderItem->fresh()->status)->toBe(OrderItemStatus::Sent);
});

test('picket officer uses pre-order fulfillment path for pre-order items', function () {
    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->create([
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);
    UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $order = Order::factory()->create(['user_id' => $buyer->id]);
    $orderItem = OrderItem::factory()->create([
        'order_id' => $order->id,
        'product_id' => $product->id,
        'status' => OrderItemStatus::Pending,
        'payment_status' => PaymentStatus::Paid,
        'is_pre_order' => true,
    ]);

    $this->actingAs($picket)
        ->put(route('picket.orders.update-status', $orderItem), [
            'status' => OrderItemStatus::Packed->value,
        ])
        ->assertSessionHasErrors('status');

    $this->actingAs($picket)
        ->put(route('picket.orders.update-status', $orderItem), [
            'status' => OrderItemStatus::InProduction->value,
        ])
        ->assertRedirect(route('picket.orders'));

    expect($orderItem->fresh()->status)->toBe(OrderItemStatus::InProduction);
});

test('picket officer can submit daily sales report', function () {
    $this->travelTo('2026-06-25 12:00:00');

    $upJurusan = UpJurusan::factory()->create();
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $upJurusan->id,
    ]);
    $consignment = UpJurusanConsignment::factory()->create(['up_jurusan_id' => $upJurusan->id]);

    $posSaleId = DB::table('up_jurusan_pos_sales')->insertGetId([
        'up_jurusan_id' => $upJurusan->id,
        'user_id' => $picket->id,
        'code' => 'POS-20260625100000-TEST',
        'total_quantity' => 2,
        'total_amount' => 6000,
        'created_at' => '2026-06-25 10:00:00',
        'updated_at' => '2026-06-25 10:00:00',
    ]);

    DB::table('up_jurusan_stock_movements')->insert([
        'up_jurusan_consignment_id' => $consignment->id,
        'up_jurusan_pos_sale_id' => $posSaleId,
        'user_id' => $picket->id,
        'type' => 'out',
        'source' => 'pos_sale',
        'quantity' => 2,
        'unit_price' => 3000,
        'gross_amount' => 6000,
        'commission_amount' => 600,
        'seller_amount' => 5400,
        'created_at' => '2026-06-25 10:00:00',
        'updated_at' => '2026-06-25 10:00:00',
    ]);

    $this->actingAs($picket)
        ->post(route('picket.up-jurusan.report.store'))
        ->assertRedirect(route('picket.reports'))
        ->assertSessionHas('success', 'Laporan penjualan hari ini sudah dibuat.');

    $this->assertDatabaseHas('up_jurusan_daily_reports', [
        'up_jurusan_id' => $upJurusan->id,
        'user_id' => $picket->id,
        'report_date' => '2026-06-25',
        'total_sold' => 2,
    ]);
    $reportId = DB::table('up_jurusan_daily_reports')
        ->where('up_jurusan_id', $upJurusan->id)
        ->where('user_id', $picket->id)
        ->where('report_date', '2026-06-25')
        ->value('id');
    $transactionId = DB::table('up_jurusan_daily_report_transactions')
        ->where('up_jurusan_daily_report_id', $reportId)
        ->where('up_jurusan_pos_sale_id', $posSaleId)
        ->value('id');

    $this->assertDatabaseHas('up_jurusan_daily_report_transactions', [
        'id' => $transactionId,
        'code' => 'POS-20260625100000-TEST',
        'total_quantity' => 2,
        'total_amount' => 6000,
        'commission_amount' => 600,
        'seller_amount' => 5400,
    ]);
    $this->assertDatabaseHas('up_jurusan_daily_report_transaction_items', [
        'up_jurusan_daily_report_transaction_id' => $transactionId,
        'product_name' => $consignment->product->name,
        'source' => 'Titipan Seller',
        'quantity' => 2,
        'unit_price' => 3000,
        'subtotal' => 6000,
    ]);

    DB::table('up_jurusan_pos_sales')->insert([
        'up_jurusan_id' => $upJurusan->id,
        'user_id' => $picket->id,
        'code' => 'POS-20260625110000-TEST',
        'total_quantity' => 3,
        'total_amount' => 9000,
        'created_at' => '2026-06-25 11:00:00',
        'updated_at' => '2026-06-25 11:00:00',
    ]);

    $this->actingAs($picket)
        ->post(route('picket.up-jurusan.report.store'))
        ->assertRedirect(route('picket.reports'));

    $this->assertDatabaseHas('up_jurusan_daily_reports', [
        'up_jurusan_id' => $upJurusan->id,
        'user_id' => $picket->id,
        'report_date' => '2026-06-25',
        'total_sold' => 2,
    ]);
    $this->assertDatabaseMissing('up_jurusan_daily_report_transactions', [
        'code' => 'POS-20260625110000-TEST',
    ]);
});

test('admin jurusan can view scoped daily transaction report', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $ownUp = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $otherUp = UpJurusan::factory()->create();
    $ownConsignment = UpJurusanConsignment::factory()->create(['up_jurusan_id' => $ownUp->id]);
    $otherConsignment = UpJurusanConsignment::factory()->create(['up_jurusan_id' => $otherUp->id]);
    $ownProduct = Product::factory()->create([
        'seller_id' => null,
        'up_jurusan_id' => $ownUp->id,
        'price' => 50000,
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);
    $picket = User::factory()->create(['role' => UserRole::PicketOfficer]);
    $buyer = User::factory()->create();
    $posSaleId = DB::table('up_jurusan_pos_sales')->insertGetId([
        'up_jurusan_id' => $ownUp->id,
        'user_id' => $picket->id,
        'code' => 'POS-20260625100000-TEST',
        'total_quantity' => 4,
        'total_amount' => 80000,
        'created_at' => '2026-06-25 10:00:00',
        'updated_at' => '2026-06-25 10:00:00',
    ]);
    $websiteOrder = Order::factory()->create([
        'user_id' => $buyer->id,
        'total_price' => 100000,
        'created_at' => '2026-06-25 11:00:00',
        'updated_at' => '2026-06-25 11:00:00',
    ]);

    DB::table('up_jurusan_stock_movements')->insert([
        [
            'up_jurusan_consignment_id' => $ownConsignment->id,
            'product_id' => null,
            'up_jurusan_pos_sale_id' => null,
            'order_id' => null,
            'user_id' => $picket->id,
            'type' => 'in',
            'source' => null,
            'quantity' => 10,
            'unit_price' => 0,
            'gross_amount' => 0,
            'commission_amount' => 0,
            'seller_amount' => 0,
            'created_at' => '2026-06-25 08:00:00',
            'updated_at' => '2026-06-25 08:00:00',
        ],
        [
            'up_jurusan_consignment_id' => $ownConsignment->id,
            'product_id' => null,
            'up_jurusan_pos_sale_id' => $posSaleId,
            'order_id' => null,
            'user_id' => $picket->id,
            'type' => 'out',
            'source' => 'pos_sale',
            'quantity' => 4,
            'unit_price' => 20000,
            'gross_amount' => 80000,
            'commission_amount' => 8000,
            'seller_amount' => 72000,
            'created_at' => '2026-06-25 10:00:00',
            'updated_at' => '2026-06-25 10:00:00',
        ],
        [
            'up_jurusan_consignment_id' => null,
            'product_id' => $ownProduct->id,
            'up_jurusan_pos_sale_id' => null,
            'order_id' => $websiteOrder->id,
            'user_id' => $buyer->id,
            'type' => 'out',
            'source' => 'online_order',
            'quantity' => 2,
            'unit_price' => 50000,
            'gross_amount' => 100000,
            'commission_amount' => 100000,
            'seller_amount' => 0,
            'created_at' => '2026-06-25 11:00:00',
            'updated_at' => '2026-06-25 11:00:00',
        ],
        [
            'up_jurusan_consignment_id' => $otherConsignment->id,
            'product_id' => null,
            'up_jurusan_pos_sale_id' => null,
            'order_id' => null,
            'user_id' => $picket->id,
            'type' => 'out',
            'source' => 'pos_sale',
            'quantity' => 99,
            'unit_price' => 0,
            'gross_amount' => 0,
            'commission_amount' => 0,
            'seller_amount' => 0,
            'created_at' => '2026-06-25 10:00:00',
            'updated_at' => '2026-06-25 10:00:00',
        ],
    ]);
    $ownReportId = DB::table('up_jurusan_daily_reports')->insertGetId([
        'up_jurusan_id' => $ownUp->id,
        'user_id' => $picket->id,
        'report_date' => '2026-06-25',
        'total_sold' => 4,
        'total_revenue' => 80000,
        'submitted_at' => '2026-06-25 12:00:00',
        'created_at' => '2026-06-25 12:00:00',
        'updated_at' => '2026-06-25 12:00:00',
    ]);
    DB::table('up_jurusan_daily_reports')->insert([
        [
            'up_jurusan_id' => $otherUp->id,
            'user_id' => $picket->id,
            'report_date' => '2026-06-25',
            'total_sold' => 99,
            'total_revenue' => 990000,
            'submitted_at' => '2026-06-25 12:00:00',
            'created_at' => '2026-06-25 12:00:00',
            'updated_at' => '2026-06-25 12:00:00',
        ],
    ]);
    $snapshotTransactionId = DB::table('up_jurusan_daily_report_transactions')->insertGetId([
        'up_jurusan_daily_report_id' => $ownReportId,
        'up_jurusan_pos_sale_id' => $posSaleId,
        'code' => 'POS-20260625100000-TEST',
        'total_quantity' => 4,
        'total_amount' => 80000,
        'commission_amount' => 8000,
        'seller_amount' => 72000,
        'sold_at' => '2026-06-25 10:00:00',
        'created_at' => '2026-06-25 12:00:00',
        'updated_at' => '2026-06-25 12:00:00',
    ]);
    DB::table('up_jurusan_daily_report_transaction_items')->insert([
        'up_jurusan_daily_report_transaction_id' => $snapshotTransactionId,
        'up_jurusan_stock_movement_id' => null,
        'product_name' => 'Snapshot Keripik',
        'source' => 'Titipan Seller',
        'quantity' => 4,
        'unit_price' => 20000,
        'subtotal' => 80000,
        'created_at' => '2026-06-25 12:00:00',
        'updated_at' => '2026-06-25 12:00:00',
    ]);

    DB::table('up_jurusan_pos_sales')
        ->where('id', $posSaleId)
        ->update(['total_amount' => 123456]);

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.reports.index', ['date' => '2026-06-25']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin-jurusan/reports/index')
            ->where('filters.date', '2026-06-25')
            ->where('summary.reports', 1)
            ->where('summary.pickets', 1)
            ->where('summary.items_sold', 4)
            ->where('summary.gross_amount', 80000)
            ->has('reports.data', 1)
            ->where('reports.data.0.up_jurusan_name', $ownUp->name),
        );

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.reports.show', $ownReportId))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin-jurusan/reports/show')
            ->where('report.id', $ownReportId)
            ->has('transactions', 1)
            ->where('transactions.0.code', 'POS-20260625100000-TEST')
            ->where('transactions.0.total_amount', 80000)
            ->where('transactions.0.items.0.product_name', 'Snapshot Keripik')
            ->where('transactions.0.items.0.subtotal', 80000),
        );
});

test('admin jurusan can view, filter, and export activity log for their own UP Jurusan', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $otherAdmin = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Bu Sri']);
    $up = UpJurusan::query()->create([
        'admin_jurusan_id' => $adminJurusan->id,
        'name' => 'Kantin AKL',
    ]);
    $otherUp = UpJurusan::query()->create([
        'admin_jurusan_id' => $otherAdmin->id,
        'name' => 'UP Lain',
    ]);
    $picket = User::factory()->create([
        'role' => UserRole::PicketOfficer,
        'up_jurusan_id' => $up->id,
        'name' => 'Rina Aulia',
    ]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create([
        'name' => 'Kue Lapis',
        'price' => 3_000,
    ]);

    $consignment = UpJurusanConsignment::query()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $up->id,
        'requested_quantity' => 30,
        'received_quantity' => 15,
        'sold_quantity' => 0,
        'status' => UpJurusanConsignmentStatus::Received,
    ]);

    UpJurusanStockMovement::query()->create([
        'up_jurusan_consignment_id' => $consignment->id,
        'user_id' => $picket->id,
        'type' => 'in',
        'quantity' => 15,
    ]);

    UpJurusanConsignment::query()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $otherUp->id,
        'requested_quantity' => 99,
        'received_quantity' => 0,
        'sold_quantity' => 0,
        'status' => UpJurusanConsignmentStatus::PendingApproval,
    ]);

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.activity-log.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin-jurusan/activity-log/index')
            ->where('upJurusanName', 'Kantin AKL')
            ->where('counts.consignment', 1)
            ->where('counts.stock', 1)
            ->has('entries', 2),
        );

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.activity-log.export', ['category' => 'consignment', 'range' => '7d']))
        ->assertOk()
        ->assertHeader('content-type', 'text/csv; charset=UTF-8');

    $chosen = $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.activity-log.export', ['range' => 'all', 'categories' => ['stock'], 'format' => 'csv']))
        ->assertOk()
        ->streamedContent();

    expect($chosen)->toContain('Stok')->not->toContain('Titipan');

    $this->actingAs($adminJurusan)
        ->get(route('admin-jurusan.activity-log.export', ['format' => 'xlsx']))
        ->assertOk()
        ->assertDownload('log-aktivitas-up-'.now()->format('Y-m-d').'.xlsx');

    $this->actingAs($picket)
        ->get(route('admin-jurusan.activity-log.index'))
        ->assertForbidden();
});
