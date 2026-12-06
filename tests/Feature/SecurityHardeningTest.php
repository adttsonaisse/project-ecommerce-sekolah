<?php

use App\Enums\BuyerViolationType;
use App\Enums\OrderItemStatus;
use App\Enums\PaymentStatus;
use App\Enums\ProductSalesMethod;
use App\Enums\ProductStatus;
use App\Enums\ReviewStatus;
use App\Enums\SanctionType;
use App\Enums\StockMovementSource;
use App\Enums\UpJurusanConsignmentStatus;
use App\Enums\UserRole;
use App\Events\SanctionIssued;
use App\Events\SanctionLifted;
use App\Listeners\SanctionIssuedNotify;
use App\Listeners\SanctionLiftedNotify;
use App\Models\BuyerViolation;
use App\Models\CartItem;
use App\Models\Category;
use App\Models\Notification as AppNotification;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Position;
use App\Models\Product;
use App\Models\Review;
use App\Models\SchoolMember;
use App\Models\SellerViolation;
use App\Models\UpJurusan;
use App\Models\UpJurusanConsignment;
use App\Models\UpJurusanStockMovement;
use App\Models\User;
use App\Support\AuthRedirect;
use App\Support\BuyerSanctionService;
use App\Support\ConsignmentPayoutService;
use App\Support\MoneyCalculationService;
use App\Support\OrderPaymentSync;
use App\Support\PaymentTransitionService;
use App\Support\SellerSanctionService;
use App\Support\SystemActor;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification as NotificationFacade;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Testing\AssertableInertia as Assert;

test('seller cannot evade violations or frame buyer using expiry cancel_reason text', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create(['stock' => 5]);
    $order = Order::factory()->for($buyer)->create();
    $item = OrderItem::factory()->for($order)->for($product)->create([
        'status' => OrderItemStatus::Pending,
        'payment_status' => PaymentStatus::Unpaid,
    ]);

    $this->actingAs($seller)
        ->post(route('seller.orders.cancel', $item), [
            'cancel_reason' => 'Pesanan melewati batas waktu pembayaran oleh pembeli',
        ])
        ->assertRedirect();

    expect($item->fresh()->status)->toBe(OrderItemStatus::Cancelled)
        ->and(SellerViolation::query()->where('user_id', $seller->id)->count())->toBe(1)
        ->and(BuyerViolation::query()->where('user_id', $buyer->id)->where('type', BuyerViolationType::UnpaidExpired->value)->count())->toBe(0);
});

test('seller shopping in buyer mode can cancel unpaid order for another sellers product without seller violation', function () {
    $buyerSeller = User::factory()->create(['role' => UserRole::Seller]);
    $otherSeller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($otherSeller, 'seller')->approved()->create(['stock' => 5]);
    $order = Order::factory()->for($buyerSeller)->create();
    $item = OrderItem::factory()->for($order)->for($product)->create([
        'status' => OrderItemStatus::Pending,
        'payment_status' => PaymentStatus::Unpaid,
    ]);

    $this->actingAs($buyerSeller)
        ->post(route('orders.cancel', $order), [
            'cancel_reason' => 'Salah pilih produk',
        ])
        ->assertRedirect(route('orders.show', $order));

    expect($item->fresh()->status)->toBe(OrderItemStatus::Cancelled)
        ->and(SellerViolation::query()->where('user_id', $buyerSeller->id)->count())->toBe(0);
});

test('unpaid online consignment order does not count toward seller payout until paid and nets on reversal', function () {
    $adminJurusan = User::factory()->create(['role' => UserRole::AdminJurusan]);
    $upJurusan = UpJurusan::factory()->create(['admin_jurusan_id' => $adminJurusan->id]);
    $picket = User::factory()->create(['role' => UserRole::PicketOfficer, 'up_jurusan_id' => $upJurusan->id]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);

    $product = Product::factory()->for($seller, 'seller')->approved()->create([
        'price' => 10_000,
        'stock' => 0,
        'sales_method' => ProductSalesMethod::UpJurusan,
    ]);
    $consignment = UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
        'status' => UpJurusanConsignmentStatus::Received,
        'commission_rate' => 10,
        'received_quantity' => 5,
        'sold_quantity' => 0,
    ]);

    CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'quantity' => 2,
    ]);

    $this->actingAs($buyer)
        ->post(route('checkout'), [
            'pickup_method' => 'pickup',
            'pickup_up_jurusan_id' => $upJurusan->id,
        ])
        ->assertSessionHasNoErrors();

    $orderItem = OrderItem::query()->where('product_id', $product->id)->firstOrFail();

    expect(MoneyCalculationService::unpaidSellerAmount($consignment->id))->toBe(0);
    expect(fn () => ConsignmentPayoutService::execute($consignment, $adminJurusan, 1))
        ->toThrow(ValidationException::class);

    PaymentTransitionService::approve($orderItem, $picket);

    expect(MoneyCalculationService::unpaidSellerAmount($consignment->id))->toBe(18_000);

    ConsignmentPayoutService::execute($consignment, $adminJurusan, 18_000, 'Lunas');
    expect(MoneyCalculationService::unpaidSellerAmount($consignment->id))->toBe(0);

    $outMovement = UpJurusanStockMovement::query()
        ->where('up_jurusan_consignment_id', $consignment->id)
        ->where('type', 'out')
        ->firstOrFail();

    UpJurusanStockMovement::query()->create([
        'up_jurusan_consignment_id' => $consignment->id,
        'user_id' => $adminJurusan->id,
        'type' => 'in',
        'source' => StockMovementSource::Reverse,
        'quantity' => $outMovement->quantity,
        ...MoneyCalculationService::reverseMovementSplit($outMovement, $outMovement->quantity),
        'reverses_movement_id' => $outMovement->id,
    ]);

    expect(MoneyCalculationService::sellerEarningsFromOutMovements($consignment->id))->toBe(0);
});

test('picket officer cannot access or mutate another UPs or self-managed items in the same order', function () {
    $upA = UpJurusan::factory()->create();
    $upB = UpJurusan::factory()->create();
    $picketA = User::factory()->create(['role' => UserRole::PicketOfficer, 'up_jurusan_id' => $upA->id]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);

    $productA = Product::factory()->for($seller, 'seller')->approved()->create([
        'sales_method' => ProductSalesMethod::UpJurusan,
        'stock' => 0,
    ]);
    $productB = Product::factory()->for($seller, 'seller')->approved()->create([
        'sales_method' => ProductSalesMethod::UpJurusan,
        'stock' => 0,
    ]);
    $selfManaged = Product::factory()->for($seller, 'seller')->approved()->create([
        'sales_method' => ProductSalesMethod::SelfManaged,
        'stock' => 5,
    ]);

    $consignmentA = UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $productA->id,
        'up_jurusan_id' => $upA->id,
        'status' => UpJurusanConsignmentStatus::Received,
        'received_quantity' => 5,
        'sold_quantity' => 1,
    ]);
    $consignmentB = UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $productB->id,
        'up_jurusan_id' => $upB->id,
        'status' => UpJurusanConsignmentStatus::Received,
        'received_quantity' => 5,
        'sold_quantity' => 1,
    ]);

    $order = Order::factory()->for($buyer)->create(['delivery_fee' => 5000]);
    $itemA = OrderItem::factory()->for($order)->for($productA)->create();
    $itemB = OrderItem::factory()->for($order)->for($productB)->create();
    $itemSelf = OrderItem::factory()->for($order)->for($selfManaged)->create();

    UpJurusanStockMovement::query()->create([
        'up_jurusan_consignment_id' => $consignmentA->id,
        'order_id' => $order->id,
        'user_id' => $buyer->id,
        'type' => 'out',
        'source' => StockMovementSource::OnlineOrder,
        'quantity' => 1,
        'unit_price' => 10_000,
        'gross_amount' => 10_000,
        'commission_amount' => 1_000,
        'seller_amount' => 9_000,
    ]);
    UpJurusanStockMovement::query()->create([
        'up_jurusan_consignment_id' => $consignmentB->id,
        'order_id' => $order->id,
        'user_id' => $buyer->id,
        'type' => 'out',
        'source' => StockMovementSource::OnlineOrder,
        'quantity' => 1,
        'unit_price' => 10_000,
        'gross_amount' => 10_000,
        'commission_amount' => 1_000,
        'seller_amount' => 9_000,
    ]);
    UpJurusanStockMovement::query()->create([
        'up_jurusan_id' => $upA->id,
        'order_id' => $order->id,
        'user_id' => $buyer->id,
        'type' => 'out',
        'source' => StockMovementSource::DeliveryFee,
        'quantity' => 1,
        'unit_price' => 5_000,
        'gross_amount' => 5_000,
        'commission_amount' => 5_000,
        'seller_amount' => 0,
    ]);

    $this->actingAs($picketA)
        ->get(route('picket.orders'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('order_items', 1)
            ->where('order_items.0.id', $itemA->id));

    foreach ([$itemB, $itemSelf] as $foreignItem) {
        $this->actingAs($picketA)
            ->post(route('picket.orders.payment.approve', $foreignItem))
            ->assertForbidden();

        $this->actingAs($picketA)
            ->put(route('picket.orders.update-status', $foreignItem), ['status' => OrderItemStatus::Ready->value])
            ->assertForbidden();

        $this->actingAs($picketA)
            ->post(route('picket.orders.cancel', $foreignItem), ['cancel_reason' => 'Test'])
            ->assertForbidden();
    }
});

test('suspended sellers products are blocked from cart and checkout', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create(['stock' => 10, 'price' => 5000]);

    $cartItem = CartItem::query()->create([
        'user_id' => $buyer->id,
        'product_id' => $product->id,
        'quantity' => 1,
    ]);

    SellerSanctionService::issueSanction($seller, SanctionType::SellingSuspension, $admin, 'Suspend');

    $this->actingAs($buyer)
        ->post(route('cart.items.store', $product), ['quantity' => 1])
        ->assertSessionHasErrors('cart');

    $this->actingAs($buyer)
        ->put(route('cart.items.update', $cartItem), ['quantity' => 2])
        ->assertSessionHasErrors('cart');

    $this->actingAs($buyer)
        ->post(route('checkout'), ['pickup_method' => 'pickup'])
        ->assertSessionHasErrors('cart');

    $this->actingAs($buyer)
        ->post(route('checkout'), [
            'pickup_method' => 'pickup',
            'buy_now_product_id' => $product->id,
            'buy_now_quantity' => 1,
        ])
        ->assertSessionHasErrors('cart');
});

test('permanently banned user cannot log in and existing session is terminated', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);

    BuyerSanctionService::issueSanction($buyer, SanctionType::PermanentBan, $admin, 'Ban permanen');

    $this->from(route('login'))
        ->post(route('login.store'), [
            'email' => $buyer->email,
            'password' => 'password',
        ])
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('email');

    $this->assertGuest();

    $this->actingAs($buyer)
        ->get(route('cart.index'))
        ->assertRedirect(route('login'));

    $this->assertGuest();
});

test('approved consignment product edited by seller returns to pending and locks price during active consignment', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $upJurusan = UpJurusan::factory()->create();
    $category = Category::factory()->create();
    $product = Product::factory()->for($seller, 'seller')->for($category)->approved()->create([
        'sales_method' => ProductSalesMethod::UpJurusan,
        'price' => 15_000,
        'stock' => 0,
    ]);
    UpJurusanConsignment::factory()->create([
        'seller_id' => $seller->id,
        'product_id' => $product->id,
        'up_jurusan_id' => $upJurusan->id,
        'status' => UpJurusanConsignmentStatus::Received,
        'received_quantity' => 5,
    ]);

    $this->actingAs($seller)
        ->from(route('seller.products.edit', $product))
        ->put(route('seller.products.update', $product), [
            'name' => 'Produk Konsinyasi Edit',
            'category_id' => $category->id,
            'description' => 'Deskripsi produk konsinyasi yang cukup panjang.',
            'price' => 20_000,
        ])
        ->assertSessionHasErrors('price');

    $this->actingAs($seller)
        ->from(route('seller.products.edit', $product))
        ->put(route('seller.products.update', $product), [
            'name' => 'Produk Konsinyasi Edit',
            'category_id' => $category->id,
            'description' => 'Deskripsi produk konsinyasi yang cukup panjang.',
            'price' => 15_000,
        ])
        ->assertRedirect(route('seller.products.index'));

    expect($product->fresh()->status)->toBe(ProductStatus::Pending);
});

test('seller cannot review their own product even after completed self-purchase', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $product = Product::factory()->for($seller, 'seller')->approved()->create(['stock' => 5]);
    $order = Order::factory()->for($seller)->create();
    OrderItem::factory()->for($order)->for($product)->create([
        'status' => OrderItemStatus::Completed,
        'payment_status' => PaymentStatus::Paid,
    ]);

    $this->actingAs($seller)
        ->get(route('catalog.show', $product))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('product.can_review', false));

    $this->actingAs($seller)
        ->from(route('catalog.show', $product))
        ->post(route('catalog.reviews.store', $product), [
            'rating' => 5,
            'comment' => 'Review diri sendiri',
        ])
        ->assertSessionHasErrors('review');

    expect(Review::query()->count())->toBe(0);
});

test('AuthRedirect rejects protocol-relative, backslash, and wrong-role subpath URLs', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);

    foreach (['https://localhost//evil.com', '//evil.com', '/\evil.com', '/admin/users', '/seller/products'] as $unsafe) {
        $request = Request::create('/login', 'GET', server: ['HTTP_HOST' => 'localhost']);
        $session = app('session.store');
        $session->put('url.intended', $unsafe);
        $request->setLaravelSession($session);
        $request->setUserResolver(fn () => $buyer);

        expect(AuthRedirect::intendedPath($request))->toBe('/');
    }
});

test('ProductImageController rejects non-image extensions, backslashes, and nested paths', function () {
    Storage::fake('r2');
    Storage::fake('public');

    foreach (['products/test.svg', 'products/sub/photo.jpg', 'products/bad\\name.jpg'] as $path) {
        $this->get(route('product-images.show', ['path' => $path]))
            ->assertForbidden();
    }
});

test('NotificationPreferencesController accepts review and rejects unknown keys or non-array payloads', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->put(route('notifications.preferences.update'), [
            'preferences' => [
                'review' => ['in_app_enabled' => false],
            ],
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('notification_preferences', [
        'user_id' => $user->id,
        'type' => 'review',
        'in_app_enabled' => 0,
    ]);

    $this->actingAs($user)
        ->from(route('notifications.preferences.index'))
        ->put(route('notifications.preferences.update'), [
            'preferences' => [
                'unknown_type' => ['in_app_enabled' => true],
            ],
        ])
        ->assertRedirect(route('notifications.preferences.index'))
        ->assertSessionHasErrors('preferences');

    $this->actingAs($user)
        ->from(route('notifications.preferences.index'))
        ->put(route('notifications.preferences.update'), [
            'preferences' => [
                'order' => 'not-an-array',
            ],
        ])
        ->assertRedirect(route('notifications.preferences.index'))
        ->assertSessionHasErrors('preferences.order');
});

test('SystemActor email cannot register, log in, or receive password reset notifications', function () {
    NotificationFacade::fake();

    $position = Position::query()->firstOrCreate(
        ['code' => Position::TEACHER],
        ['name' => 'Guru'],
    );
    SchoolMember::factory()->teacher()->create([
        'position_id' => $position->id,
        'identity_number' => '198501012010011999',
        'name' => 'Attacker',
    ]);
    $systemEmail = SystemActor::email();

    $this->from(route('register'))
        ->post(route('register.store'), [
            'email' => $systemEmail,
            'phone' => '081234567890',
            'position_id' => $position->id,
            'identity_number' => '198501012010011999',
            'password' => 'SuperSecret123!',
            'password_confirmation' => 'SuperSecret123!',
        ])
        ->assertSessionHasErrors('email');

    $systemActor = SystemActor::getOrCreate();
    $systemActor->forceFill(['password' => 'KnownPass123!'])->save();

    $this->from(route('login'))
        ->post(route('login.store'), [
            'email' => $systemActor->email,
            'password' => 'KnownPass123!',
        ])
        ->assertSessionHasErrors('email');

    $systemActor->sendPasswordResetNotification('dummy-token');
    NotificationFacade::assertNothingSent();
});

test('web responses include baseline security headers', function () {
    $response = $this->get(route('home'));

    $response->assertOk()
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
});

test('password update rotates remember_token and revokes other database sessions', function () {
    $user = User::factory()->create(['remember_token' => 'old-remember-token']);

    DB::table('sessions')->insert([
        'id' => 'stale-session-id',
        'user_id' => $user->id,
        'ip_address' => '127.0.0.1',
        'user_agent' => 'TestAgent',
        'payload' => base64_encode('[]'),
        'last_activity' => time(),
    ]);

    $this->actingAs($user)
        ->from(route('security.edit'))
        ->put(route('user-password.update'), [
            'current_password' => 'password',
            'password' => 'NewPassword123!',
            'password_confirmation' => 'NewPassword123!',
        ])
        ->assertRedirect(route('security.edit'));

    expect($user->fresh()->remember_token)->not->toBe('old-remember-token')
        ->and(DB::table('sessions')->where('id', 'stale-session-id')->exists())->toBeFalse();
});

test('CatalogProductPayload excludes pending and rejected reviews from catalog summary', function () {
    $product = Product::factory()->approved()->create(['stock' => 5]);
    $buyerA = User::factory()->create();
    $buyerB = User::factory()->create();

    Review::query()->create([
        'product_id' => $product->id,
        'user_id' => $buyerA->id,
        'rating' => 1,
        'status' => ReviewStatus::Pending,
        'comment' => 'Pending review',
    ]);
    Review::query()->create([
        'product_id' => $product->id,
        'user_id' => $buyerB->id,
        'rating' => 2,
        'status' => ReviewStatus::Rejected,
        'comment' => 'Rejected review',
    ]);

    $this->get(route('catalog.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.data.0.review_summary', null));
});

test('OrderPaymentSync marks order Paid when active items are Paid and others are Cancelled', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $order = Order::factory()->for($buyer)->create(['payment_status' => PaymentStatus::Unpaid]);

    OrderItem::factory()->for($order)->create([
        'status' => OrderItemStatus::Packed,
        'payment_status' => PaymentStatus::Paid,
        'payment_confirmed_at' => now(),
    ]);
    OrderItem::factory()->for($order)->create([
        'status' => OrderItemStatus::Cancelled,
        'payment_status' => PaymentStatus::Unpaid,
    ]);

    OrderPaymentSync::sync($order);

    expect($order->fresh()->payment_status)->toBe(PaymentStatus::Paid);
});

test('AdminOrderController cancel succeeds when cancel_reason is omitted', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $order = Order::factory()->for($buyer)->create(['total_price' => 25_000]);
    OrderItem::factory()->for($order)->create([
        'status' => OrderItemStatus::Pending,
        'payment_status' => PaymentStatus::Unpaid,
    ]);

    $this->actingAs($admin)
        ->post(route('admin.orders.cancel', $order))
        ->assertRedirect()
        ->assertSessionHas('success');
});

test('SanctionIssuedNotify and SanctionLiftedNotify direct sellers to seller dashboard', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);

    app(SanctionIssuedNotify::class)->handle(new SanctionIssued(
        sanctionId: 101,
        userId: $seller->id,
        type: SanctionType::ListingBan,
        reason: 'Test',
    ));

    app(SanctionLiftedNotify::class)->handle(new SanctionLifted(
        sanctionId: 101,
        userId: $seller->id,
        type: SanctionType::ListingBan,
    ));

    $issued = AppNotification::query()->where('user_id', $seller->id)->where('key', 'sanction:101')->firstOrFail();
    $lifted = AppNotification::query()->where('user_id', $seller->id)->where('key', 'sanction-lifted:101')->firstOrFail();

    expect($issued->href)->toBe(route('seller.dashboard', absolute: false))
        ->and($lifted->href)->toBe(route('seller.dashboard', absolute: false));
});
