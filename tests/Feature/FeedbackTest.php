<?php

use App\Enums\OrderItemStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Jobs\SendFeedbackToTelegram;
use App\Models\AppFeedback;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\Review;
use App\Models\User;
use App\Support\FeedbackPrompts;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Support\SessionKey;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config(['services.telegram' => ['bot_token' => 'rahasia-token', 'chat_id' => '4242']]);
    config(['inertia.ssr.enabled' => false]);
    Http::preventStrayRequests();
});

function connectTelegram(): void
{
    Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => []])]);
}

test('every role can send feedback and it reaches Telegram', function (UserRole $role) {
    connectTelegram();
    $user = User::factory()->create(['role' => $role, 'name' => 'Sari Wulandari']);

    $this->actingAs($user)->postJson(route('feedback.store'), [
        'type' => 'suggestion', 'rating' => 4, 'message' => "Tambahin mode gelap\n<b>dong</b>",
        'anonymous' => false, 'page' => 'orders/index', 'device' => 'phone',
    ])->assertCreated();

    $feedback = AppFeedback::query()->sole();
    expect($feedback)->user_id->toBe($user->id)->role->toBe($role)->rating->toBe(4)
        ->and($feedback->telegram_sent_at)->not->toBeNull();

    Http::assertSentCount(1);
    Http::assertSent(fn ($request) => str_ends_with($request->url(), '/botrahasia-token/sendMessage')
        && $request['chat_id'] === '4242'
        && ! isset($request['parse_mode'])
        && str_contains($request['text'], 'SmeCart · Saran')
        && str_contains($request['text'], '★★★★☆ (4/5)')
        && str_contains($request['text'], "Tambahin mode gelap\n<b>dong</b>")
        && str_contains($request['text'], 'Sari Wulandari')
        && str_contains($request['text'], 'orders/index · HP')
        && ! str_contains($request['text'], $user->email));
})->with(UserRole::cases());

test('guests can not send feedback', function () {
    $this->postJson(route('feedback.store'), ['message' => 'Halo', 'anonymous' => false])->assertUnauthorized();
});

test('feedback without a name keeps no trace of who sent it', function () {
    connectTelegram();
    $user = User::factory()->create(['name' => 'Budi Santoso', 'role' => UserRole::Seller]);

    $this->actingAs($user)->postJson(route('feedback.store'), ['type' => 'criticism', 'message' => 'Ribet', 'anonymous' => true])->assertCreated();

    expect(AppFeedback::query()->sole()->user_id)->toBeNull();
    Http::assertSent(fn ($request) => str_contains($request['text'], 'Tanpa nama (Penjual)') && ! str_contains($request['text'], 'Budi'));

    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]))->get(route('admin.feedback.index'))
        ->assertDontSee('Budi Santoso')
        ->assertInertia(fn (Assert $page) => $page->where('feedback.data.0.name', null)->where('feedback.data.0.message', 'Ribet'));
});

test('a screenshot is sent along and only admins can open it', function () {
    connectTelegram();
    Storage::fake('local');
    $user = User::factory()->create();

    $this->actingAs($user)->postJson(route('feedback.store'), [
        'type' => 'bug', 'message' => 'Error', 'anonymous' => false, 'photo' => UploadedFile::fake()->image('layar.png'),
    ])->assertCreated();

    $feedback = AppFeedback::query()->sole();
    Storage::disk('local')->assertExists($feedback->photo_path);
    Http::assertSent(fn ($request) => str_ends_with($request->url(), '/sendPhoto') && $request->isMultipart());

    $this->get(route('admin.feedback.photo', $feedback))->assertForbidden();
    $this->get('/media/'.$feedback->photo_path)->assertNotFound();
    $this->actingAs(User::factory()->create(['role' => UserRole::Admin]))->get(route('admin.feedback.photo', $feedback))->assertOk();
});

test('feedback needs a message or a rating', function (array $data, string $field) {
    $this->actingAs(User::factory()->create())
        ->postJson(route('feedback.store'), ['anonymous' => false, ...$data])
        ->assertUnprocessable()
        ->assertJsonValidationErrors($field);

    expect(AppFeedback::query()->count())->toBe(0);
})->with([
    'empty' => [['message' => '  '], 'message'],
    'too long' => [['message' => str_repeat('a', 1001)], 'message'],
    'six stars' => [['rating' => 6], 'rating'],
    'unknown type' => [['message' => 'Hai', 'type' => 'spam'], 'type'],
    'not a photo' => [['message' => 'Hai', 'photo' => 'bukan-file'], 'photo'],
    'odd page' => [['message' => 'Hai', 'page' => "orders\nDari: Admin"], 'page'],
]);

test('feedback is kept when Telegram is not connected or fails, and sent later', function () {
    config(['services.telegram.bot_token' => null]);
    $this->actingAs(User::factory()->create())->postJson(route('feedback.store'), ['message' => 'Satu', 'anonymous' => false])->assertCreated();
    expect(AppFeedback::query()->sole()->telegram_sent_at)->toBeNull();

    config(['services.telegram.bot_token' => 'rahasia-token']);
    $this->travel(11)->minutes();
    connectTelegram();
    $this->artisan('feedback:telegram --resend')->assertSuccessful();
    $this->artisan('feedback:telegram --resend')->assertSuccessful();

    expect(AppFeedback::query()->sole()->telegram_sent_at)->not->toBeNull();
    Http::assertSentCount(1);
});

test('a failing Telegram never shows the bot token', function () {
    Http::fake(fn () => throw new ConnectionException('cURL error 28 for https://api.telegram.org/botrahasia-token/sendMessage'));
    $feedback = AppFeedback::query()->create(['role' => UserRole::Buyer, 'message' => 'Halo']);

    expect(fn () => (new SendFeedbackToTelegram($feedback->id))->handle())
        ->toThrow(fn (RuntimeException $exception) => expect((string) $exception)->not->toContain('rahasia-token'));
    expect($feedback->refresh()->telegram_sent_at)->toBeNull();
});

test('the setup command finds the chat and sends a test message', function () {
    config(['services.telegram.chat_id' => null]);
    Http::fake([
        '*/getUpdates' => Http::response(['ok' => true, 'result' => [['message' => ['chat' => ['id' => 777, 'first_name' => 'Adit']]]]]),
        '*/sendMessage' => Http::response(['ok' => true, 'result' => []]),
    ]);

    $this->artisan('feedback:telegram')->expectsOutputToContain('TELEGRAM_CHAT_ID=777')->assertSuccessful();
    config(['services.telegram.chat_id' => '777']);
    $this->artisan('feedback:telegram')->expectsOutputToContain('terkirim')->assertSuccessful();
});

/** A finished order ready to be reviewed. */
function reviewable(User $buyer): Product
{
    $product = Product::factory()->create();
    $order = Order::factory()->create(['user_id' => $buyer->id, 'status' => OrderStatus::Completed]);
    OrderItem::factory()->create([
        'order_id' => $order->id, 'product_id' => $product->id,
        'status' => OrderItemStatus::Completed, 'payment_status' => PaymentStatus::Paid,
    ]);

    return $product;
}

test('the popup asks after an activity, at most once a day', function () {
    Queue::fake();
    $buyer = User::factory()->create();
    $review = fn () => $this->actingAs($buyer)
        ->withHeader('X-Inertia', 'true')
        ->post(route('catalog.reviews.store', reviewable($buyer)), ['rating' => 5, 'is_anonymous' => false]);
    $asked = fn () => session(SessionKey::FLASH_DATA.'.feedbackPrompt');

    $review()->assertRedirect();
    expect($asked())->toMatchArray(['trigger' => 'catalog.reviews.store']);

    session()->flush();
    $review()->assertRedirect();
    expect($asked())->toBeNull();

    $this->travel(25)->hours();
    $review()->assertRedirect();
    expect($asked())->not->toBeNull();

    // Telling us anything counts as having been asked.
    session()->flush();
    $this->travel(25)->hours();
    $this->actingAs($buyer->refresh())->postJson(route('feedback.store'), ['rating' => 5, 'anonymous' => true])->assertCreated();
    $review()->assertRedirect();
    expect($asked())->toBeNull();
    expect(Review::query()->count())->toBe(4);
});

test('the popup stays away after a mistake, when muted, or when switched off', function () {
    $buyer = User::factory()->create();
    $product = reviewable($buyer);
    $asked = fn () => session(SessionKey::FLASH_DATA.'.feedbackPrompt');

    $this->actingAs($buyer)->withHeader('X-Inertia', 'true')->post(route('catalog.reviews.store', $product), [])->assertSessionHasErrors();
    expect($asked())->toBeNull()->and($buyer->refresh()->feedback_asked_at)->toBeNull();

    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $this->actingAs($admin)->put(route('admin.feedback.prompts'), ['enabled' => false])->assertSessionHasNoErrors();
    expect(FeedbackPrompts::ask($buyer, 'checkout'))->toBeNull();
    $this->put(route('admin.feedback.prompts'), ['enabled' => true]);

    $this->actingAs($buyer)->postJson(route('feedback.mute'))->assertOk();
    expect(FeedbackPrompts::ask($buyer->refresh(), 'checkout'))->toBeNull()
        ->and(FeedbackPrompts::ask($admin, 'checkout'))->not->toBeNull()
        ->and(FeedbackPrompts::ask(User::factory()->create(), 'cart.items.store'))->toBeNull();
});

test('every activity that can ask exists', function () {
    foreach (array_keys(FeedbackPrompts::QUESTIONS) as $route) {
        expect(Route::has($route))->toBeTrue($route);
    }
});

test('admins see, filter, and export the feedback', function () {
    $student = User::factory()->create(['name' => 'Rina']);
    AppFeedback::query()->create(['user_id' => $student->id, 'role' => UserRole::Buyer, 'type' => 'bug', 'message' => 'Keranjang error', 'rating' => 2]);
    AppFeedback::query()->create(['role' => UserRole::Seller, 'rating' => 5]);
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)->get(route('admin.feedback.index'))->assertInertia(fn (Assert $page) => $page
        ->component('admin/feedback/index')
        ->where('summary', ['total' => 2, 'bugs' => 1, 'suggestions' => 0, 'criticisms' => 0, 'ratings' => [0, 1, 0, 0, 1]])
        ->where('roles.0', ['value' => 'buyer', 'label' => 'Pembeli', 'total' => 1, 'average' => 2])
        ->where('telegramConnected', true)
        ->where('promptsEnabled', true)
        ->has('feedback.data', 2));

    foreach ([['type' => 'rating'], ['role' => 'seller']] as $filter) {
        $this->get(route('admin.feedback.index', $filter))->assertInertia(fn (Assert $page) => $page->has('feedback.data', 1)->where('feedback.data.0.role', 'Penjual'));
    }

    $this->get(route('admin.feedback.index', ['q' => 'rina']))->assertInertia(fn (Assert $page) => $page->has('feedback.data', 1));

    $csv = $this->get(route('admin.feedback.export', ['format' => 'csv']))->streamedContent();
    expect($csv)->toContain('Keranjang error', 'Rina', 'Tanpa nama');

    foreach ([UserRole::Buyer, UserRole::Seller, UserRole::AdminJurusan, UserRole::PicketOfficer] as $role) {
        $this->actingAs(User::factory()->create(['role' => $role]))->get(route('admin.feedback.index'))->assertForbidden();
        $this->get(route('admin.feedback.export'))->assertForbidden();
    }
});
