<?php

use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Events\OrderMessageSent;
use App\Events\OrderMessagesRead;
use App\Models\Category;
use App\Models\Order;
use App\Models\OrderConversation;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\SchoolClass;
use App\Models\User;
use Database\Seeders\SchoolReferenceSeeder;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Event;
use Inertia\Testing\AssertableInertia as Assert;

test('buyer and seller can open a single order conversation per seller', function () {
    $category = Category::factory()->create(['name' => 'ATK', 'slug' => 'atk']);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $sellerA = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Toko A']);
    $sellerB = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Toko B']);

    $prodA1 = Product::factory()->create(['seller_id' => $sellerA->id, 'category_id' => $category->id, 'name' => 'Buku']);
    $prodA2 = Product::factory()->create(['seller_id' => $sellerA->id, 'category_id' => $category->id, 'name' => 'Pulpen']);
    $prodB1 = Product::factory()->create(['seller_id' => $sellerB->id, 'category_id' => $category->id, 'name' => 'Penggaris']);

    $order = Order::factory()->create(['user_id' => $buyer->id, 'code' => 'TRX-CHAT-01']);

    OrderItem::factory()->create(['order_id' => $order->id, 'product_id' => $prodA1->id, 'product_name' => $prodA1->name]);
    OrderItem::factory()->create(['order_id' => $order->id, 'product_id' => $prodA2->id, 'product_name' => $prodA2->name]);
    OrderItem::factory()->create(['order_id' => $order->id, 'product_id' => $prodB1->id, 'product_name' => $prodB1->name]);

    $firstRes = $this->actingAs($buyer)
        ->postJson(route('orders.chat.open', ['order' => $order->id, 'seller' => $sellerA->id]));

    $firstRes->assertOk()
        ->assertJsonPath('conversation.order_id', $order->id)
        ->assertJsonPath('conversation.seller_id', $sellerA->id)
        ->assertJsonPath('conversation.counterpart.name', 'Toko A');

    $conversationIdA = $firstRes->json('conversation.id');

    $secondRes = $this->actingAs($sellerA)
        ->postJson(route('orders.chat.open', ['order' => $order->id, 'seller' => $sellerA->id]));

    $secondRes->assertOk()
        ->assertJsonPath('conversation.id', $conversationIdA);

    $thirdRes = $this->actingAs($buyer)
        ->postJson(route('orders.chat.open', ['order' => $order->id, 'seller' => $sellerB->id]));

    $thirdRes->assertOk()
        ->assertJsonPath('conversation.seller_id', $sellerB->id);

    expect($thirdRes->json('conversation.id'))->not->toBe($conversationIdA)
        ->and(OrderConversation::query()->where('order_id', $order->id)->count())->toBe(2);
});

test('opening chat denies unrelated buyers and non-participating sellers', function () {
    $category = Category::factory()->create(['name' => 'Buku', 'slug' => 'buku']);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $otherBuyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $unrelatedSeller = User::factory()->create(['role' => UserRole::Seller]);

    $product = Product::factory()->create(['seller_id' => $seller->id, 'category_id' => $category->id]);
    $order = Order::factory()->create(['user_id' => $buyer->id]);
    OrderItem::factory()->create(['order_id' => $order->id, 'product_id' => $product->id]);

    $this->actingAs($otherBuyer)
        ->postJson(route('orders.chat.open', ['order' => $order->id, 'seller' => $seller->id]))
        ->assertForbidden();

    $this->actingAs($buyer)
        ->postJson(route('orders.chat.open', ['order' => $order->id, 'seller' => $unrelatedSeller->id]))
        ->assertNotFound();
});

test('buyer and seller messages persist and dispatch reverb broadcast events', function () {
    Event::fake([OrderMessageSent::class, OrderMessagesRead::class]);

    $buyer = User::factory()->create(['role' => UserRole::Buyer, 'name' => 'Rina Pembeli']);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Toko Jaya']);
    $order = Order::factory()->create(['user_id' => $buyer->id, 'code' => 'TRX-MSG-99']);
    $conversation = OrderConversation::factory()->create([
        'order_id' => $order->id,
        'buyer_id' => $buyer->id,
        'seller_id' => $seller->id,
    ]);

    $response = $this->actingAs($buyer)
        ->postJson(route('chats.messages.store', $conversation), [
            'body' => '  Kak, apakah pesanan saya bisa dikirim hari ini?  ',
        ]);

    $response->assertCreated()
        ->assertJsonPath('message.sender_id', $buyer->id)
        ->assertJsonPath('message.sender_name', 'Rina Pembeli')
        ->assertJsonPath('message.body', 'Kak, apakah pesanan saya bisa dikirim hari ini?');

    $conversation->refresh();
    expect($conversation->last_message_at)->not->toBeNull();

    Event::assertDispatched(OrderMessageSent::class, function (OrderMessageSent $event) use ($conversation, $seller, $order): bool {
        $channels = array_map(fn ($ch) => $ch->name, $event->broadcastOn());

        return $event->broadcastAs() === 'order-message.sent'
            && in_array("private-order-chat.{$conversation->id}", $channels, true)
            && in_array("private-user.{$seller->id}.chat", $channels, true)
            && $event->orderCode === $order->code
            && $event->recipientUnreadCount === 1;
    });

    $this->actingAs($buyer)
        ->postJson(route('chats.messages.store', $conversation), ['body' => '   '])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['body']);
});

test('opening conversation or calling markRead marks messages read and broadcasts read receipt', function () {
    Event::fake([OrderMessageSent::class, OrderMessagesRead::class]);

    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $order = Order::factory()->create(['user_id' => $buyer->id]);
    $conversation = OrderConversation::factory()->create([
        'order_id' => $order->id,
        'buyer_id' => $buyer->id,
        'seller_id' => $seller->id,
    ]);

    $this->actingAs($buyer)->postJson(route('chats.messages.store', $conversation), [
        'body' => 'Halo kak, cek stok ya.',
    ])->assertCreated();

    $this->actingAs($seller)->get(route('chats.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('chatBadge.unreadCount', 1)
            ->has('conversations', 1)
            ->where('conversations.0.unread_count', 1));

    $readRes = $this->actingAs($seller)->postJson(route('chats.read', $conversation));

    $readRes->assertOk()
        ->assertJsonPath('ok', true)
        ->assertJsonPath('unread_count', 0);

    Event::assertDispatched(OrderMessagesRead::class, function (OrderMessagesRead $event) use ($conversation, $seller): bool {
        $channels = array_map(fn ($ch) => $ch->name, $event->broadcastOn());

        return $event->broadcastAs() === 'order-messages.read'
            && in_array("private-order-chat.{$conversation->id}", $channels, true)
            && $event->readerId === $seller->id;
    });
});

test('outsiders cannot view or post in someone elses order conversation', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $outsider = User::factory()->create(['role' => UserRole::Buyer]);
    $order = Order::factory()->create(['user_id' => $buyer->id]);
    $conversation = OrderConversation::factory()->create([
        'order_id' => $order->id,
        'buyer_id' => $buyer->id,
        'seller_id' => $seller->id,
    ]);

    $this->actingAs($outsider)->get(route('chats.show', $conversation))->assertForbidden();
    $this->actingAs($outsider)->getJson(route('chats.messages.index', $conversation))->assertForbidden();
    $this->actingAs($outsider)->postJson(route('chats.messages.store', $conversation), ['body' => 'test'])->assertForbidden();
    $this->actingAs($outsider)->postJson(route('chats.read', $conversation))->assertForbidden();
});

test('broadcast channel authorization protects private order chat and user chat channels', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $outsider = User::factory()->create(['role' => UserRole::Buyer]);
    $order = Order::factory()->create(['user_id' => $buyer->id]);
    $conversation = OrderConversation::factory()->create([
        'order_id' => $order->id,
        'buyer_id' => $buyer->id,
        'seller_id' => $seller->id,
    ]);

    config()->set('broadcasting.default', 'reverb');
    config()->set('broadcasting.connections.reverb.key', 'test-key');
    config()->set('broadcasting.connections.reverb.secret', 'test-secret');
    config()->set('broadcasting.connections.reverb.app_id', '123456');

    Broadcast::forgetDrivers();
    require base_path('routes/channels.php');

    $this->actingAs($buyer)->postJson('/broadcasting/auth', [
        'socket_id' => '1234.5678',
        'channel_name' => "private-order-chat.{$conversation->id}",
    ])->assertOk();

    $this->actingAs($seller)->postJson('/broadcasting/auth', [
        'socket_id' => '1234.5678',
        'channel_name' => "private-order-chat.{$conversation->id}",
    ])->assertOk();

    $this->actingAs($outsider)->postJson('/broadcasting/auth', [
        'socket_id' => '1234.5678',
        'channel_name' => "private-order-chat.{$conversation->id}",
    ])->assertForbidden();

    $this->actingAs($buyer)->postJson('/broadcasting/auth', [
        'socket_id' => '1234.5678',
        'channel_name' => "private-user.{$buyer->id}.chat",
    ])->assertOk();

    $this->actingAs($outsider)->postJson('/broadcasting/auth', [
        'socket_id' => '1234.5678',
        'channel_name' => "private-user.{$buyer->id}.chat",
    ])->assertForbidden();
});

test('buyer and seller order detail pages expose chat targets and unread counts', function () {
    $category = Category::factory()->create(['name' => 'Elektronik', 'slug' => 'elektronik']);
    $buyer = User::factory()->create(['role' => UserRole::Buyer, 'name' => 'Budi Buyer']);
    $seller = User::factory()->create(['role' => UserRole::Seller, 'name' => 'Sinta Seller']);
    $product = Product::factory()->create(['seller_id' => $seller->id, 'category_id' => $category->id, 'name' => 'Kabel HDMI']);
    $order = Order::factory()->create(['user_id' => $buyer->id, 'code' => 'TRX-DETAIL-7']);
    $orderItem = OrderItem::factory()->create([
        'order_id' => $order->id,
        'product_id' => $product->id,
        'product_name' => 'Kabel HDMI',
    ]);

    $conversation = OrderConversation::factory()->create([
        'order_id' => $order->id,
        'buyer_id' => $buyer->id,
        'seller_id' => $seller->id,
    ]);

    $this->actingAs($seller)->postJson(route('chats.messages.store', $conversation), [
        'body' => 'Pesanan sudah dikemas ya.',
    ])->assertCreated();

    $this->actingAs($buyer)->get(route('orders.show', $order))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('chatBadge.unreadCount', 1)
            ->has('order.chat_sellers', 1)
            ->where('order.chat_sellers.0.seller_id', $seller->id)
            ->where('order.chat_sellers.0.seller_name', 'Sinta Seller')
            ->where('order.chat_sellers.0.conversation_id', $conversation->id)
            ->where('order.chat_sellers.0.unread_count', 1));

    $this->actingAs($seller)->get(route('seller.orders.show', $orderItem))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('orderItem.chat.order_id', $order->id)
            ->where('orderItem.chat.seller_id', $seller->id)
            ->where('orderItem.chat.buyer_id', $buyer->id)
            ->where('orderItem.chat.conversation_id', $conversation->id)
            ->where('orderItem.chat.unread_count', 0));
});

test('seller chat view exposes buyer class, order total and a counterpart profile', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $category = Category::factory()->create();
    $schoolClass = SchoolClass::query()->firstOrFail();
    $buyer = User::factory()->create(['role' => UserRole::Buyer, 'class_id' => $schoolClass->id]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $roti = Product::factory()->create(['seller_id' => $seller->id, 'category_id' => $category->id, 'name' => 'Roti']);
    $teh = Product::factory()->create(['seller_id' => $seller->id, 'category_id' => $category->id, 'name' => 'Teh']);

    $earlier = Order::factory()->create(['user_id' => $buyer->id, 'pickup_method' => 'pickup']);
    OrderItem::factory()->create([
        'order_id' => $earlier->id,
        'product_id' => $roti->id,
        'product_name' => 'Roti',
        'quantity' => 3,
        'subtotal' => 15_000,
        'payment_status' => PaymentStatus::Paid->value,
    ]);
    $order = Order::factory()->create(['user_id' => $buyer->id, 'pickup_method' => 'pickup']);
    OrderItem::factory()->create([
        'order_id' => $order->id,
        'product_id' => $teh->id,
        'product_name' => 'Teh',
        'quantity' => 1,
        'subtotal' => 4_000,
    ]);
    $conversation = OrderConversation::query()->create([
        'order_id' => $order->id,
        'buyer_id' => $buyer->id,
        'seller_id' => $seller->id,
    ]);

    $this->actingAs($seller)
        ->get(route('chats.show', $conversation))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('activeConversation.counterpart.class', $schoolClass->name)
            ->where('activeConversation.order_total', 4_000)
            ->has('activeConversation.order_payment.method')
            ->where('profile.orders', 2)
            ->where('profile.spent', 15_000)
            ->where('profile.usual_pickup', 'pickup')
            ->where('profile.favourites.0.name', 'Roti')
            ->where('profile.favourites.0.quantity', 3),
        );

    $this->actingAs($seller)
        ->get(route('chats.index'))
        ->assertInertia(fn (Assert $page) => $page->where('profile', null));
});
