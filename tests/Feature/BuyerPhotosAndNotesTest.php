<?php

use App\Enums\OrderItemStatus;
use App\Enums\ProductStatus;
use App\Enums\ReviewStatus;
use App\Enums\UserRole;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\OrderConversation;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config(['filesystems.disks.r2.bucket' => null]);
    Storage::fake('public');
    Storage::fake('local');
});

test('people can save, replace and remove their profile photo', function () {
    $user = User::factory()->create(['role' => UserRole::Buyer]);

    $this->actingAs($user)
        ->post(route('avatar.update'), ['photo' => UploadedFile::fake()->image('me.jpg', 300, 300)])
        ->assertSessionHasNoErrors();

    $first = $user->refresh()->avatar_path;
    Storage::disk('public')->assertExists($first);
    $this->get($user->avatarUrl())->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');

    $this->post(route('avatar.update'), ['photo' => UploadedFile::fake()->image('me2.png', 300, 300)]);
    Storage::disk('public')->assertMissing($first);

    $this->delete(route('avatar.destroy'));
    expect($user->refresh()->avatar_path)->toBeNull()
        ->and(Storage::disk('public')->allFiles('avatars'))->toBe([]);
});

test('profile photos must be small images', function (UploadedFile $file) {
    $user = User::factory()->create(['role' => UserRole::Seller]);

    $this->actingAs($user)->post(route('avatar.update'), ['photo' => $file])->assertSessionHasErrors('photo');

    expect($user->refresh()->avatar_path)->toBeNull();
})->with([
    'a pdf' => fn () => UploadedFile::fake()->create('cv.pdf', 10, 'application/pdf'),
    'an svg' => fn () => UploadedFile::fake()->create('x.svg', 10, 'image/svg+xml'),
    'too large' => fn () => UploadedFile::fake()->image('big.jpg')->size(2100),
]);

test('media only serves the public photo folders', function () {
    Storage::disk('local')->put('chat/secret.jpg', 'x');

    $this->get('/media/chat/secret.jpg')->assertNotFound();
    $this->get('/media/documents/a.jpg')->assertNotFound();
    $this->get('/media/avatars/../../.env')->assertNotFound();
});

test('a cart note follows the line into the order', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $product = Product::factory()->create(['status' => ProductStatus::Approved, 'stock' => 10]);

    $this->actingAs($buyer)
        ->post(route('cart.items.store', $product), ['quantity' => 1, 'note' => 'tanpa es'])
        ->assertSessionHasNoErrors();

    // Adding more without a note keeps the earlier one.
    $this->post(route('cart.items.store', $product), ['quantity' => 1]);
    expect(CartItem::query()->sole())->note->toBe('tanpa es')->quantity->toBe(2);

    $this->post(route('checkout'), ['pickup_method' => 'pickup'])->assertSessionHasNoErrors();
    expect(OrderItem::query()->sole()->buyer_note)->toBe('tanpa es');

    $this->post(route('cart.items.store', $product), ['quantity' => 1, 'note' => str_repeat('a', 256)])
        ->assertSessionHasErrors('note');
});

test('reviews carry photos and can hide the buyer name', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer, 'name' => 'Nama Rahasia']);
    $product = Product::factory()->create(['status' => ProductStatus::Approved]);
    OrderItem::factory()->create([
        'order_id' => Order::factory()->create(['user_id' => $buyer->id])->id,
        'product_id' => $product->id,
        'status' => OrderItemStatus::Completed,
    ]);

    $this->actingAs($buyer)->post(route('catalog.reviews.store', $product), [
        'rating' => 5,
        'comment' => 'Enak',
        'is_anonymous' => 1,
        'photos' => [UploadedFile::fake()->image('a.jpg'), UploadedFile::fake()->image('b.jpg')],
    ])->assertSessionHasNoErrors();

    $review = Review::query()->sole();
    expect($review->photos)->toHaveCount(2)->and($review->is_anonymous)->toBeTrue();

    $review->update(['status' => ReviewStatus::Approved]);

    $this->get(route('catalog.show', $product))->assertInertia(fn (Assert $page) => $page
        ->where('product.reviews.0.user_name', 'Pembeli anonim')
        ->where('product.reviews.0.user_avatar', null)
        ->has('product.reviews.0.photos', 2));

    // Keep one photo, add one; a made-up path is ignored.
    [$kept, $dropped] = $review->photos;
    $this->put(route('catalog.reviews.update', $product), [
        'rating' => 4,
        'keep_photos' => [$kept, 'avatars/someone-else.jpg'],
        'photos' => [UploadedFile::fake()->image('c.jpg')],
    ])->assertSessionHasNoErrors();

    expect($review->refresh()->photos)->toHaveCount(2)->toContain($kept)
        ->not->toContain('avatars/someone-else.jpg');
    Storage::disk('public')->assertMissing($dropped);
});

test('only the two people in a chat can open its photos', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $conversation = OrderConversation::query()->create([
        'order_id' => Order::factory()->create(['user_id' => $buyer->id])->id,
        'buyer_id' => $buyer->id,
        'seller_id' => $seller->id,
    ]);

    $photo = $this->actingAs($buyer)->postJson(route('chats.messages.store', $conversation), [
        'body' => 'Laporan masalah',
        'photo' => UploadedFile::fake()->image('bukti.jpg'),
    ])->assertCreated()->json('message.photo');

    $this->actingAs($seller)->get($photo)->assertOk();
    $this->actingAs(User::factory()->create(['role' => UserRole::Buyer]))->get($photo)->assertForbidden();
});
