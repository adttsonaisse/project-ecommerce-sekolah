<?php

use App\Enums\OrderStatus;
use App\Enums\UserRole;
use App\Models\Notification;
use App\Models\Order;
use App\Models\SellerApplication;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('buyer can submit a seller application', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);

    $this->actingAs($buyer)
        ->get(route('seller-application.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('seller-application/index')
            ->where('application', null)
        );

    $this->actingAs($buyer)
        ->post(route('seller-application.store'), [
            'store_name' => 'Toko ATK XI RPL',
            'phone' => '08123456789',
            'product_plan' => 'Alat tulis dan karya jurusan.',
            'reason' => 'Ingin latihan jualan.',
        ])
        ->assertRedirect(route('seller-application.index'));

    $this->assertDatabaseHas('seller_applications', [
        'user_id' => $buyer->id,
        'store_name' => 'Toko ATK XI RPL',
        'status' => SellerApplication::PENDING,
    ]);
});

test('buyer cannot submit another pending seller application', function () {
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    SellerApplication::factory()->create([
        'user_id' => $buyer->id,
        'status' => SellerApplication::PENDING,
    ]);

    $this->actingAs($buyer)
        ->from(route('seller-application.index'))
        ->post(route('seller-application.store'), [
            'store_name' => 'Toko Kedua',
            'phone' => '08123456789',
            'product_plan' => 'Produk lain.',
        ])
        ->assertRedirect(route('seller-application.index'))
        ->assertSessionHasErrors('store_name');
});

test('admin can approve seller application and promote buyer to seller', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $application = SellerApplication::factory()->create([
        'user_id' => $buyer->id,
        'status' => SellerApplication::PENDING,
    ]);

    $this->actingAs($admin)
        ->get(route('admin.seller-applications.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/seller-applications/index')
            ->has('sellerApplications.data', 1)
            ->where('sellerApplications.data.0.id', $application->id)
        );

    $this->actingAs($admin)
        ->post(route('admin.seller-applications.approve', $application))
        ->assertRedirect(route('admin.seller-applications.index'));

    $this->assertDatabaseHas('seller_applications', [
        'id' => $application->id,
        'status' => SellerApplication::APPROVED,
        'reviewed_by' => $admin->id,
    ]);
    $this->assertDatabaseHas('users', [
        'id' => $buyer->id,
        'role' => UserRole::Seller->value,
    ]);
});

test('admin can reject seller application', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $application = SellerApplication::factory()->create([
        'user_id' => $buyer->id,
        'status' => SellerApplication::PENDING,
    ]);

    $this->actingAs($admin)
        ->post(route('admin.seller-applications.reject', $application), [
            'rejection_reason' => 'Data belum lengkap.',
        ])
        ->assertRedirect(route('admin.seller-applications.index'));

    $this->assertDatabaseHas('seller_applications', [
        'id' => $application->id,
        'status' => SellerApplication::REJECTED,
        'reviewed_by' => $admin->id,
        'rejection_reason' => 'Data belum lengkap.',
    ]);
    $this->assertDatabaseHas('users', [
        'id' => $buyer->id,
        'role' => UserRole::Buyer->value,
    ]);
});

test('rejecting without a reason fails and leaves the application pending', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $application = SellerApplication::factory()->create([
        'user_id' => $buyer->id,
        'status' => SellerApplication::PENDING,
    ]);

    foreach ([[], ['rejection_reason' => ''], ['rejection_reason' => '   ']] as $payload) {
        $this->actingAs($admin)
            ->from(route('admin.seller-applications.index'))
            ->post(route('admin.seller-applications.reject', $application), $payload)
            ->assertRedirect(route('admin.seller-applications.index'))
            ->assertSessionHasErrors('rejection_reason');
    }

    $this->assertDatabaseHas('seller_applications', [
        'id' => $application->id,
        'status' => SellerApplication::PENDING,
        'rejection_reason' => null,
    ]);
    expect(
        Notification::query()->where('user_id', $buyer->id)->exists(),
    )->toBeFalse();
});

test('rejected buyer receives a notification containing the reason', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $application = SellerApplication::factory()->create([
        'user_id' => $buyer->id,
        'store_name' => 'Toko ATK XI RPL',
        'status' => SellerApplication::PENDING,
    ]);

    $this->actingAs($admin)
        ->post(route('admin.seller-applications.reject', $application), [
            'rejection_reason' => '  Data belum lengkap.  ',
        ])
        ->assertRedirect(route('admin.seller-applications.index'));

    $this->assertDatabaseHas('seller_applications', [
        'id' => $application->id,
        'status' => SellerApplication::REJECTED,
        'rejection_reason' => 'Data belum lengkap.',
    ]);

    $notification = Notification::query()
        ->where('user_id', $buyer->id)
        ->where('key', "seller-application:{$application->id}:rejected")
        ->firstOrFail();

    expect($notification->description)->toContain('Data belum lengkap.');
});

test('approve fails when the application is not pending', function (string $initialStatus) {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $application = SellerApplication::factory()->create([
        'user_id' => $buyer->id,
        'status' => $initialStatus,
    ]);

    $this->actingAs($admin)
        ->post(route('admin.seller-applications.approve', $application))
        ->assertRedirect()
        ->assertSessionHasErrors('application');

    $this->assertDatabaseHas('seller_applications', [
        'id' => $application->id,
        'status' => $initialStatus,
    ]);
    $this->assertDatabaseHas('users', [
        'id' => $buyer->id,
        'role' => UserRole::Buyer->value,
    ]);
})->with([
    'already approved' => SellerApplication::APPROVED,
    'already rejected' => SellerApplication::REJECTED,
]);

test('reject fails when the application is not pending', function (string $initialStatus) {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $application = SellerApplication::factory()->create([
        'user_id' => $buyer->id,
        'status' => $initialStatus,
    ]);

    $this->actingAs($admin)
        ->post(route('admin.seller-applications.reject', $application), [
            'rejection_reason' => 'Data belum lengkap.',
        ])
        ->assertRedirect()
        ->assertSessionHasErrors('application');

    $this->assertDatabaseHas('seller_applications', [
        'id' => $application->id,
        'status' => $initialStatus,
    ]);
    $this->assertDatabaseHas('users', [
        'id' => $buyer->id,
        'role' => UserRole::Buyer->value,
    ]);
})->with([
    'already approved' => SellerApplication::APPROVED,
    'already rejected' => SellerApplication::REJECTED,
]);

test('approve fails when the applicant is not a buyer', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $seller = User::factory()->create(['role' => UserRole::Seller]);
    $application = SellerApplication::factory()->create([
        'user_id' => $seller->id,
        'status' => SellerApplication::PENDING,
    ]);

    $this->actingAs($admin)
        ->from(route('admin.seller-applications.index'))
        ->post(route('admin.seller-applications.approve', $application))
        ->assertSessionHasErrors('application');

    $this->assertDatabaseHas('seller_applications', [
        'id' => $application->id,
        'status' => SellerApplication::PENDING,
    ]);
    $this->assertDatabaseHas('users', [
        'id' => $seller->id,
        'role' => UserRole::Seller->value,
    ]);
});

test('admin seller applications page exposes approval blocker when applicant has active order', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $clearBuyer = User::factory()->create(['role' => UserRole::Buyer]);
    $blockedBuyer = User::factory()->create(['role' => UserRole::Buyer]);

    Order::factory()->for($blockedBuyer)->create(['status' => OrderStatus::Open]);

    $clearApp = SellerApplication::factory()->create([
        'user_id' => $clearBuyer->id,
        'status' => SellerApplication::PENDING,
        'created_at' => now()->subMinute(),
    ]);
    $blockedApp = SellerApplication::factory()->create([
        'user_id' => $blockedBuyer->id,
        'status' => SellerApplication::PENDING,
        'created_at' => now(),
    ]);

    $this->actingAs($admin)
        ->get(route('admin.seller-applications.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/seller-applications/index')
            ->has('sellerApplications.data', 2)
            ->where('sellerApplications.data.0.id', $blockedApp->id)
            ->where('sellerApplications.data.0.approval_blocker', 'Pengajuan seller tidak dapat disetujui selama buyer masih memiliki pesanan aktif.')
            ->where('sellerApplications.data.1.id', $clearApp->id)
            ->where('sellerApplications.data.1.approval_blocker', null),
        );
});
