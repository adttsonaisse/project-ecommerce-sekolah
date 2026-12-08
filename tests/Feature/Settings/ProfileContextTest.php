<?php

use App\Enums\UserRole;
use App\Models\SellerApplication;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('seller settings show the approved store and break-time slots', function () {
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    SellerApplication::factory()->for($seller)->create([
        'store_name' => 'Kantin Lama',
        'status' => SellerApplication::REJECTED,
    ]);
    SellerApplication::factory()->for($seller)->create([
        'store_name' => 'Kantin Store',
        'product_plan' => 'Snack dan minuman',
        'status' => SellerApplication::APPROVED,
        'reviewed_at' => now(),
    ]);

    $this->actingAs($seller)
        ->get(route('profile.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('settings/profile')
            ->where('profileContext.store.name', 'Kantin Store')
            ->where('profileContext.store.description', 'Snack dan minuman')
            ->has('profileContext.slots', 3)
            ->where('profileContext.slots.0.key', 'break_1')
            ->where('profileContext.payment_methods', ['Tunai', 'Transfer', 'QRIS']),
        );
});

test('staff settings carry no store or slots', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $this->actingAs($admin)
        ->get(route('profile.edit'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('profileContext.store', null)
            ->where('profileContext.slots', null),
        );
});
