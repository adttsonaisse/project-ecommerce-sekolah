<?php

use App\Enums\UserRole;
use App\Models\Position;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\User;
use Database\Seeders\SchoolReferenceSeeder;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::registration());
});

test('registration screen can be rendered', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $response = $this->get(route('register'));

    $response->assertOk();
});

test('lookup returns biodata for unclaimed student and teacher', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $studentPosition = Position::query()->where('code', Position::STUDENT)->firstOrFail();
    $teacherPosition = Position::query()->where('code', Position::TEACHER)->firstOrFail();
    $schoolClass = SchoolClass::query()->with('major')->firstOrFail();

    SchoolMember::factory()->student($schoolClass)->create([
        'identity_number' => '1024001',
        'name' => 'Budi Santoso',
    ]);
    SchoolMember::factory()->teacher()->create([
        'identity_number' => '198501012010011001',
        'name' => 'Bu Rina',
    ]);

    $this->postJson(route('register.lookup'), [
        'position_id' => $studentPosition->id,
        'identity_number' => '1024001',
    ])
        ->assertOk()
        ->assertJson([
            'status' => 'available',
            'member' => [
                'identity_number' => '1024001',
                'name' => 'Budi Santoso',
                'position' => ['code' => Position::STUDENT],
                'school_class' => [
                    'id' => $schoolClass->id,
                    'name' => $schoolClass->name,
                ],
            ],
        ]);

    $this->postJson(route('register.lookup'), [
        'position_id' => $teacherPosition->id,
        'identity_number' => '198501012010011001',
    ])
        ->assertOk()
        ->assertJson([
            'status' => 'available',
            'member' => [
                'identity_number' => '198501012010011001',
                'name' => 'Bu Rina',
                'position' => ['code' => Position::TEACHER],
                'school_class' => null,
            ],
        ]);
});

test('lookup returns 404 for unknown identity and 409 for already registered member', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $studentPosition = Position::query()->where('code', Position::STUDENT)->firstOrFail();
    $schoolClass = SchoolClass::query()->firstOrFail();
    $existingUser = User::factory()->create();

    SchoolMember::factory()->student($schoolClass)->claimedBy($existingUser)->create([
        'identity_number' => '1024009',
    ]);

    $this->postJson(route('register.lookup'), [
        'position_id' => $studentPosition->id,
        'identity_number' => '9999999',
    ])
        ->assertNotFound()
        ->assertJson(['status' => 'not_found']);

    $this->postJson(route('register.lookup'), [
        'position_id' => $studentPosition->id,
        'identity_number' => '1024009',
    ])
        ->assertStatus(409)
        ->assertJson(['status' => 'already_registered']);
});

test('lookup endpoint is rate limited at 15 attempts per minute', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $studentPosition = Position::query()->where('code', Position::STUDENT)->firstOrFail();

    foreach (range(1, 15) as $attempt) {
        $this->postJson(route('register.lookup'), [
            'position_id' => $studentPosition->id,
            'identity_number' => "MISSING{$attempt}",
        ])->assertNotFound();
    }

    $this->postJson(route('register.lookup'), [
        'position_id' => $studentPosition->id,
        'identity_number' => 'MISSING16',
    ])->assertStatus(429);
});

test('new students can register using pre-imported NIS and locked biodata', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $studentPosition = Position::query()->where('code', Position::STUDENT)->firstOrFail();
    $schoolClass = SchoolClass::query()->firstOrFail();
    $otherClass = SchoolClass::query()->where('id', '!=', $schoolClass->id)->firstOrFail();

    $member = SchoolMember::factory()->student($schoolClass)->create([
        'identity_number' => '1024001',
        'name' => 'Nama Resmi Sekolah',
    ]);

    // Client attempts to spoof name and class_id — server must lock them to school_members.
    $response = $this->post(route('register.store'), [
        'name' => 'Nama Palsu',
        'email' => 'test@example.com',
        'phone' => '08123456789',
        'position_id' => $studentPosition->id,
        'identity_number' => '1024001',
        'class_id' => $otherClass->id,
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertGuest();
    $this->assertDatabaseHas('users', [
        'email' => 'test@example.com',
        'name' => 'Nama Resmi Sekolah',
        'role' => UserRole::Buyer->value,
        'position_id' => $studentPosition->id,
        'class_id' => $schoolClass->id,
    ]);

    $user = User::query()->where('email', 'test@example.com')->firstOrFail();
    expect($member->fresh()->user_id)->toBe($user->id);

    $response
        ->assertRedirect(route('login'))
        ->assertSessionHas('status', 'Registrasi berhasil. Silakan masuk menggunakan akun yang baru dibuat.');
});

test('teachers can register using pre-imported NIP without a class', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $teacherPosition = Position::query()->where('code', Position::TEACHER)->firstOrFail();
    $member = SchoolMember::factory()->teacher()->create([
        'identity_number' => '198501012010011001',
        'name' => 'Guru Resmi',
    ]);

    $response = $this->post(route('register.store'), [
        'email' => 'teacher@example.com',
        'phone' => '08123456789',
        'position_id' => $teacherPosition->id,
        'identity_number' => '198501012010011001',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertGuest();
    $this->assertDatabaseHas('users', [
        'email' => 'teacher@example.com',
        'name' => 'Guru Resmi',
        'role' => UserRole::Buyer->value,
        'position_id' => $teacherPosition->id,
        'class_id' => null,
    ]);

    $user = User::query()->where('email', 'teacher@example.com')->firstOrFail();
    expect($member->fresh()->user_id)->toBe($user->id);

    $response
        ->assertRedirect(route('login'))
        ->assertSessionHas('status', 'Registrasi berhasil. Silakan masuk menggunakan akun yang baru dibuat.');
});

test('unregistered or already claimed NIS and NIP cannot register', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $studentPosition = Position::query()->where('code', Position::STUDENT)->firstOrFail();
    $schoolClass = SchoolClass::query()->firstOrFail();
    $existingUser = User::factory()->create();

    SchoolMember::factory()->student($schoolClass)->claimedBy($existingUser)->create([
        'identity_number' => '1024555',
    ]);

    $this->post(route('register.store'), [
        'email' => 'ghost@example.com',
        'phone' => '08123456789',
        'position_id' => $studentPosition->id,
        'identity_number' => '9999999',
        'password' => 'password',
        'password_confirmation' => 'password',
    ])->assertInvalid(['identity_number']);

    $this->post(route('register.store'), [
        'email' => 'claimed@example.com',
        'phone' => '08123456789',
        'position_id' => $studentPosition->id,
        'identity_number' => '1024555',
        'password' => 'password',
        'password_confirmation' => 'password',
    ])->assertInvalid(['identity_number']);

    $this->assertDatabaseMissing('users', ['email' => 'ghost@example.com']);
    $this->assertDatabaseMissing('users', ['email' => 'claimed@example.com']);
});

test('phone number is required when registering', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $teacherPosition = Position::query()->where('code', Position::TEACHER)->firstOrFail();
    SchoolMember::factory()->teacher()->create([
        'identity_number' => '198501012010011002',
    ]);

    $response = $this->post(route('register.store'), [
        'email' => 'test@example.com',
        'position_id' => $teacherPosition->id,
        'identity_number' => '198501012010011002',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $response->assertInvalid(['phone']);
    $this->assertGuest();
});

test('invalid phone numbers are rejected when registering', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $teacherPosition = Position::query()->where('code', Position::TEACHER)->firstOrFail();
    SchoolMember::factory()->teacher()->create([
        'identity_number' => '198501012010011003',
    ]);

    $response = $this->post(route('register.store'), [
        'email' => 'test@example.com',
        'phone' => 'not-a-number',
        'position_id' => $teacherPosition->id,
        'identity_number' => '198501012010011003',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $response->assertInvalid(['phone']);
    $this->assertGuest();
});

test('phone number is stored when registering', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $teacherPosition = Position::query()->where('code', Position::TEACHER)->firstOrFail();
    SchoolMember::factory()->teacher()->create([
        'identity_number' => '198501012010011004',
        'name' => 'Guru Simpan WA',
    ]);

    $response = $this->post(route('register.store'), [
        'email' => 'test@example.com',
        'phone' => '08123456789',
        'position_id' => $teacherPosition->id,
        'identity_number' => '198501012010011004',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertDatabaseHas('users', [
        'email' => 'test@example.com',
        'phone' => '08123456789',
    ]);
    $response
        ->assertRedirect(route('login'))
        ->assertSessionHas('status', 'Registrasi berhasil. Silakan masuk menggunakan akun yang baru dibuat.');
});

test('users cannot become sellers directly from registration', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $teacherPosition = Position::query()->where('code', Position::TEACHER)->firstOrFail();
    SchoolMember::factory()->teacher()->create([
        'identity_number' => '198501012010011005',
        'name' => 'Seller User',
    ]);

    $response = $this->post(route('register.store'), [
        'email' => 'seller@example.com',
        'phone' => '08123456789',
        'account_type' => 'seller',
        'position_id' => $teacherPosition->id,
        'identity_number' => '198501012010011005',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertGuest();
    $this->assertDatabaseHas('users', [
        'email' => 'seller@example.com',
        'role' => UserRole::Buyer->value,
        'position_id' => $teacherPosition->id,
        'class_id' => null,
    ]);
    $response
        ->assertRedirect(route('login'))
        ->assertSessionHas('status', 'Registrasi berhasil. Silakan masuk menggunakan akun yang baru dibuat.');
});
