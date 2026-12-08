<?php

use App\Enums\UserRole;
use App\Models\Notification;
use App\Models\NotificationPreference;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('notification preferences can be saved again once rows exist', function () {
    $user = User::factory()->create(['role' => UserRole::Seller]);
    $save = fn (bool $review) => $this->actingAs($user)
        ->put(route('notifications.preferences.update'), [
            'preferences' => [
                'order' => ['in_app_enabled' => true],
                'review' => ['in_app_enabled' => $review],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $save(false);
    $save(true);

    expect(NotificationPreference::query()->where('user_id', $user->id)->count())->toBe(2)
        ->and(NotificationPreference::inAppMap($user->id))->toMatchArray([
            'order' => true,
            'review' => true,
            'stock' => true,
        ]);
});

test('notification center lists counts per type and the in-app switches', function () {
    $user = User::factory()->create(['role' => UserRole::Seller]);
    $make = fn (string $type, bool $read, bool $dismissed = false) => Notification::query()->create([
        'user_id' => $user->id,
        'key' => fake()->unique()->uuid(),
        'type' => $type,
        'title' => 'Notif',
        'href' => '/',
        'read_at' => $read ? now() : null,
        'dismissed_at' => $dismissed ? now() : null,
    ]);
    $make('order', false);
    $make('order', true);
    $make('stock', false);
    $make('review', false, dismissed: true);
    NotificationPreference::query()->create(['user_id' => $user->id, 'type' => 'stock', 'in_app_enabled' => false]);

    $this->actingAs($user)
        ->get(route('notifications.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Notifications/index')
            ->where('counts.all', 3)
            ->where('counts.unread', 2)
            ->where('counts.order', 2)
            ->where('counts.stock', 1)
            ->where('counts.review', 0)
            ->where('preferences.stock', false)
            ->where('preferences.order', true)
            ->where('lowStockThreshold', 5),
        );
});
