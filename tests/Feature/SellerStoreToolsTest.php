<?php

use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\ChatBlock;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderConversation;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\SchoolMember;
use App\Models\StockReceipt;
use App\Models\User;
use App\Models\UserReport;
use App\Services\OrderChatService;
use Database\Seeders\SchoolReferenceSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config(['filesystems.disks.r2.bucket' => null]);
    Storage::fake('local');
});

function sellerUser(): User
{
    return User::factory()->create(['role' => UserRole::Seller]);
}

function buyerUser(): User
{
    return User::factory()->create(['role' => UserRole::Buyer]);
}

function chatBetween(User $buyer, User $seller): OrderConversation
{
    return OrderConversation::query()->create([
        'order_id' => Order::factory()->create(['user_id' => $buyer->id])->id,
        'buyer_id' => $buyer->id,
        'seller_id' => $seller->id,
    ]);
}

test('buyers can not order from a paused store until it opens again', function () {
    $seller = sellerUser();
    $buyer = buyerUser();
    $product = Product::factory()->create(['seller_id' => $seller->id, 'status' => ProductStatus::Approved, 'stock' => 5]);
    CartItem::query()->create(['user_id' => $buyer->id, 'product_id' => $product->id, 'quantity' => 1]);

    $this->actingAs($seller)
        ->post(route('seller.store.pause'), ['duration' => 'manual', 'message' => 'Libur ujian.'])
        ->assertSessionHasNoErrors();

    $this->actingAs($buyer);
    $this->post(route('cart.items.store', $product), ['quantity' => 1])->assertSessionHasErrors('cart');
    $this->post(route('checkout'), ['pickup_method' => 'pickup'])->assertSessionHasErrors('cart');
    $this->get(route('catalog.show', $product))->assertInertia(fn (Assert $page) => $page
        ->where('product.closed_reason', fn (string $reason) => str_contains($reason, 'Libur ujian.')));
    $this->get(route('cart.index'))->assertInertia(fn (Assert $page) => $page->where('items.0.is_valid', false));

    $this->actingAs($seller)->delete(route('seller.store.resume'));
    $this->actingAs($buyer)->post(route('checkout'), ['pickup_method' => 'pickup'])->assertSessionHasNoErrors();
});

test('a pause ends by itself', function () {
    $this->travelTo('2026-12-10 03:00:00');
    $seller = sellerUser();

    $this->actingAs($seller)->post(route('seller.store.pause'), ['duration' => 'today']);
    expect($seller->refresh()->isSalesPaused())->toBeTrue();

    // Midnight in Jakarta is 17:00 UTC.
    $this->travelTo('2026-12-10 17:00:01');
    expect($seller->refresh()->isSalesPaused())->toBeFalse();

    $this->post(route('seller.store.pause'), ['duration' => 'date'])->assertSessionHasErrors('until');
});

test('receiving stock adds to products and variants and keeps the receipt', function () {
    $seller = sellerUser();
    $plain = Product::factory()->create(['seller_id' => $seller->id, 'stock' => 2]);
    $withVariants = Product::factory()->create(['seller_id' => $seller->id, 'stock' => 3]);
    $variant = ProductVariant::query()->create(['product_id' => $withVariants->id, 'name' => 'M', 'price' => 1000, 'stock' => 3]);

    $this->actingAs($seller)->post(route('seller.inventory.receipts.store'), [
        'supplier' => 'Toko Roti',
        'received_on' => now()->toDateString(),
        'items' => [
            ['product_id' => $plain->id, 'quantity' => 10, 'unit_cost' => 500],
            ['product_id' => $withVariants->id, 'variant_id' => $variant->id, 'quantity' => 4, 'unit_cost' => 1000],
        ],
        'photo' => UploadedFile::fake()->image('nota.jpg'),
    ])->assertSessionHasNoErrors();

    $receipt = StockReceipt::query()->sole();
    expect($plain->refresh()->stock)->toBe(12)
        ->and($variant->refresh()->stock)->toBe(7)
        ->and($withVariants->refresh()->stock)->toBe(7)
        ->and($receipt->total_cost)->toBe(9000);

    $this->get(route('seller.inventory.receipts.photo', $receipt))->assertOk();
    $this->actingAs(sellerUser())->get(route('seller.inventory.receipts.photo', $receipt))->assertForbidden();
});

test('sellers can not receive stock for products they do not stock themselves', function () {
    $seller = sellerUser();
    $mine = Product::factory()->create(['seller_id' => $seller->id, 'stock' => 2]);
    $other = Product::factory()->create(['seller_id' => sellerUser()->id, 'stock' => 2]);
    $consigned = Product::factory()->create(['seller_id' => $seller->id, 'stock' => 2, 'sales_method' => ProductSalesMethod::UpJurusan]);

    foreach ([$other, $consigned] as $product) {
        $this->actingAs($seller)->post(route('seller.inventory.receipts.store'), [
            'received_on' => now()->toDateString(),
            'items' => [
                ['product_id' => $mine->id, 'quantity' => 1],
                ['product_id' => $product->id, 'quantity' => 1],
            ],
        ])->assertSessionHasErrors('items');
    }

    expect($mine->refresh()->stock)->toBe(2)->and(StockReceipt::query()->count())->toBe(0);
});

test('a muted chat leaves the unread badge alone', function () {
    $seller = sellerUser();
    $buyer = buyerUser();
    $conversation = chatBetween($buyer, $seller);
    $chat = app(OrderChatService::class);

    $this->actingAs($seller)->post(route('chats.mute', $conversation), ['muted' => true]);
    $this->actingAs($buyer)->postJson(route('chats.messages.store', $conversation), ['body' => 'Halo'])->assertCreated();

    expect($chat->unreadCountFor($seller))->toBe(0);

    $this->actingAs($seller)->post(route('chats.mute', $conversation), ['muted' => false]);
    expect($chat->unreadCountFor($seller))->toBe(1);
});

test('a resolved chat opens again with a new message and only sellers resolve', function () {
    $seller = sellerUser();
    $buyer = buyerUser();
    $conversation = chatBetween($buyer, $seller);

    $this->actingAs($buyer)->post(route('chats.resolve', $conversation), ['resolved' => true])->assertForbidden();
    $this->actingAs($seller)->post(route('chats.resolve', $conversation), ['resolved' => true]);
    expect($conversation->refresh()->resolved_at)->not->toBeNull();

    $this->actingAs($buyer)->postJson(route('chats.messages.store', $conversation), ['body' => 'Lagi'])->assertCreated();
    expect($conversation->refresh()->resolved_at)->toBeNull();
});

test('blocking stops messages both ways until it is lifted', function () {
    $seller = sellerUser();
    $buyer = buyerUser();
    $conversation = chatBetween($buyer, $seller);

    $this->actingAs($seller)->post(route('chats.block', $conversation), ['blocked' => true]);
    $this->actingAs($seller)->post(route('chats.block', $conversation), ['blocked' => true]);
    expect(ChatBlock::query()->count())->toBe(1);

    $this->actingAs($buyer)->postJson(route('chats.messages.store', $conversation), ['body' => 'Halo'])->assertForbidden();
    $this->actingAs($seller)->postJson(route('chats.messages.store', $conversation), ['body' => 'Halo'])->assertForbidden();

    // The blocked person can not lift it.
    $this->actingAs($buyer)->post(route('chats.block', $conversation), ['blocked' => false]);
    $this->actingAs($buyer)->postJson(route('chats.messages.store', $conversation), ['body' => 'Halo'])->assertForbidden();

    $this->actingAs($seller)->post(route('chats.block', $conversation), ['blocked' => false]);
    $this->actingAs($buyer)->postJson(route('chats.messages.store', $conversation), ['body' => 'Halo'])->assertCreated();
});

test('reports reach admins, who can close them', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $seller = sellerUser();
    $conversation = chatBetween(buyerUser(), $seller);

    $this->actingAs($seller)->post(route('chats.report', $conversation), ['reason' => 'Spam'])->assertSessionHasNoErrors();

    $report = UserReport::query()->sole();
    expect($report->reported_id)->toBe($conversation->buyer_id)
        ->and(Notification::query()->where('user_id', $admin->id)->where('key', "user-report:{$report->id}")->exists())->toBeTrue();

    $this->actingAs($admin)->get(route('admin.sanctions.index'))
        ->assertInertia(fn (Assert $page) => $page->has('reports', 1));
    $this->post(route('admin.user-reports.close', $report));
    expect($report->refresh()->closed_at)->not->toBeNull();
});

test('outsiders can not touch a chat', function (string $route, array $data) {
    $conversation = chatBetween(buyerUser(), sellerUser());

    $this->actingAs(sellerUser())->post(route($route, $conversation), $data)->assertForbidden();
})->with([
    ['chats.mute', ['muted' => true]],
    ['chats.resolve', ['resolved' => true]],
    ['chats.block', ['blocked' => true]],
    ['chats.report', ['reason' => 'x']],
]);

test('import previews report rows without saving anything', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $before = SchoolMember::query()->count();

    $file = UploadedFile::fake()->createWithContent('guru.csv', "nip,nama_lengkap\n19900101,Budi Santoso\n,Tanpa Nomor\n");
    $this->actingAs($admin)
        ->postJson(route('admin.users.members.import.preview'), ['position_code' => 'teacher', 'file' => $file])
        ->assertOk()
        ->assertJsonPath('created', 1)
        ->assertJsonPath('errors.0.row', 3)
        ->assertJsonPath('errors.0.name', 'Tanpa Nomor');
    expect(SchoolMember::query()->count())->toBe($before);

    $products = UploadedFile::fake()->createWithContent('produk.csv', "nama_produk,kategori,harga,stok,deskripsi\nEs Jeruk,Tidak Ada,5000,3,Minuman segar sekali\n");
    $this->actingAs(sellerUser())
        ->postJson(route('seller.products.import.preview'), ['file' => $products])
        ->assertOk()
        ->assertJsonPath('created', 0)
        ->assertJsonPath('errors.0.name', 'Es Jeruk');
    expect(Product::query()->count())->toBe(0);
});
