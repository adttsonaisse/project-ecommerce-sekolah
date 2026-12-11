<?php

use App\Enums\SanctionStatus;
use App\Enums\SanctionType;
use App\Enums\UserRole;
use App\Models\Sanction;
use App\Models\SchoolMember;
use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Laravel\Fortify\Features;

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('users can authenticate using the login screen', function () {
    $user = User::factory()->create([
        'role' => UserRole::Admin,
    ]);

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('seller users are redirected to the seller dashboard after login', function () {
    $user = User::factory()->create([
        'role' => UserRole::Seller,
    ]);

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('seller.dashboard', absolute: false));
});

test('admin jurusan users are redirected to dashboard after login', function () {
    $user = User::factory()->create([
        'role' => UserRole::AdminJurusan,
    ]);

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('admin-jurusan.dashboard', absolute: false));
});

test('picket officer users are redirected to picket dashboard after login', function () {
    $user = User::factory()->create([
        'role' => UserRole::PicketOfficer,
    ]);

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('picket.dashboard', absolute: false));
});

test('seller users are not redirected to the admin dashboard from intended url', function () {
    $user = User::factory()->create([
        'role' => UserRole::Seller,
    ]);

    $response = $this
        ->withSession(['url.intended' => route('dashboard')])
        ->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('seller.dashboard', absolute: false));
});

test('admin users are not redirected to the seller dashboard from intended url', function () {
    $user = User::factory()->create([
        'role' => UserRole::Admin,
    ]);

    $response = $this
        ->withSession(['url.intended' => route('seller.dashboard')])
        ->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('users can still be redirected to safe intended urls after login', function () {
    $user = User::factory()->create([
        'role' => UserRole::Seller,
    ]);

    $response = $this
        ->withSession(['url.intended' => route('profile.edit')])
        ->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'password',
        ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('profile.edit', absolute: false));
});

test('users with two factor enabled are redirected to two factor challenge', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $user = User::factory()->withTwoFactor()->create();

    $response = $this->post(route('login'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $response->assertRedirect(route('two-factor.login'));
    $response->assertSessionHas('login.id', $user->id);
    $this->assertGuest();
});

test('users can not authenticate with invalid password', function () {
    $user = User::factory()->create();

    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $this->assertGuest();
});

test('signed-in users who open a guest page go to their own home', function (UserRole $role, string $home) {
    $this->actingAs(User::factory()->create(['role' => $role]));

    foreach (['login', 'register', 'password.request'] as $page) {
        $this->get(route($page))->assertRedirect(route($home, absolute: false));
    }
})->with([
    'admin' => [UserRole::Admin, 'dashboard'],
    'admin jurusan' => [UserRole::AdminJurusan, 'admin-jurusan.dashboard'],
    'seller' => [UserRole::Seller, 'seller.dashboard'],
    'picket officer' => [UserRole::PicketOfficer, 'picket.dashboard'],
    'buyer' => [UserRole::Buyer, 'home'],
]);

test('users can logout', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post(route('logout'));

    $response->assertRedirect(route('home'));

    $this->assertGuest();
});

test('users are rate limited', function () {
    $user = User::factory()->create();

    $throttleKey = Str::transliterate(Str::lower($user->email).'|127.0.0.1');

    RateLimiter::increment(md5('login'.$throttleKey), amount: 5);

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $response->assertTooManyRequests();
});

test('activated students can authenticate using NIS', function () {
    $user = User::factory()->create([
        'role' => UserRole::Buyer,
    ]);
    SchoolMember::factory()->student()->claimedBy($user)->create([
        'identity_number' => '1024001',
    ]);

    $response = $this->post(route('login.store'), [
        'email' => ' 1024 001 ',
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user);
    $response->assertRedirect(route('home', absolute: false));
});

test('activated teachers can authenticate using NIP', function () {
    $user = User::factory()->create([
        'role' => UserRole::Seller,
    ]);
    SchoolMember::factory()->teacher()->claimedBy($user)->create([
        'identity_number' => '198501012010011001',
    ]);

    $response = $this->post(route('login.store'), [
        'email' => '198501012010011001',
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user);
    $response->assertRedirect(route('seller.dashboard', absolute: false));
});

test('unactivated school members cannot authenticate using NIS or NIP', function () {
    SchoolMember::factory()->student()->create([
        'identity_number' => '1024999',
        'user_id' => null,
    ]);

    $this->post(route('login.store'), [
        'email' => '1024999',
        'password' => 'password',
    ]);

    $this->assertGuest();
});

test('users cannot authenticate using NIS or NIP with invalid password', function () {
    $user = User::factory()->create([
        'role' => UserRole::Buyer,
    ]);
    SchoolMember::factory()->student()->claimedBy($user)->create([
        'identity_number' => '1024002',
    ]);

    $this->post(route('login.store'), [
        'email' => '1024002',
        'password' => 'wrong-password',
    ]);

    $this->assertGuest();
});

test('permanently banned user cannot authenticate using NIS or NIP', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $user = User::factory()->create(['role' => UserRole::Buyer]);
    SchoolMember::factory()->student()->claimedBy($user)->create([
        'identity_number' => '1024003',
    ]);

    Sanction::query()->create([
        'user_id' => $user->id,
        'issued_by' => $admin->id,
        'type' => SanctionType::PermanentBan->value,
        'status' => SanctionStatus::Active->value,
        'reason' => 'Pelanggaran berat.',
        'starts_at' => now()->subMinute(),
    ]);

    $this->from(route('login'))
        ->post(route('login.store'), [
            'email' => '1024003',
            'password' => 'password',
        ])
        ->assertSessionHasErrors('email');

    $this->assertGuest();
});

test('login using NIS or NIP is rate limited', function () {
    $user = User::factory()->create();
    SchoolMember::factory()->student()->claimedBy($user)->create([
        'identity_number' => '1024004',
    ]);

    $throttleKey = Str::transliterate('1024004|127.0.0.1');

    RateLimiter::increment(md5('login'.$throttleKey), amount: 5);

    $this->post(route('login.store'), [
        'email' => '1024004',
        'password' => 'wrong-password',
    ])->assertTooManyRequests();
});
