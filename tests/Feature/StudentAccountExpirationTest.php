<?php

use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Position;
use App\Models\Product;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\User;
use App\Services\StudentExpirationService;
use Database\Seeders\SchoolReferenceSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Inertia\Testing\AssertableInertia as Assert;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

function createExpirationImportSpreadsheet(string $filename, array $rows): UploadedFile
{
    $spreadsheet = new Spreadsheet;
    $sheet = $spreadsheet->getActiveSheet();
    $sheet->setTitle('Data Siswa');

    foreach ($rows as $rowIndex => $rowValues) {
        foreach ($rowValues as $colIndex => $value) {
            $columnLetter = Coordinate::stringFromColumnIndex($colIndex + 1);
            $sheet->setCellValue("{$columnLetter}".($rowIndex + 1), $value);
        }
    }

    $tempPath = tempnam(sys_get_temp_dir(), 'educart_exp_xlsx_');
    $xlsxPath = $tempPath.'.xlsx';
    @unlink($tempPath);

    $writer = new Xlsx($spreadsheet);
    $writer->save($xlsxPath);

    return new UploadedFile(
        $xlsxPath,
        $filename,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        null,
        true,
    );
}

test('default expiration calculation adds 3 years from reference date', function () {
    $augustDate = Carbon::create(2026, 8, 15, 10, 0, 0);
    $decemberDate = Carbon::create(2026, 12, 7, 7, 30, 0);

    expect(StudentExpirationService::defaultExpiration($augustDate)->toDateTimeString())
        ->toBe('2029-08-15 23:59:59')
        ->and(StudentExpirationService::defaultExpiration($decemberDate)->toDateTimeString())
        ->toBe('2029-12-07 23:59:59');
});

test('manual student creation and excel import set 3-year or custom expiration dates', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $class10 = SchoolClass::query()->where('grade_level', 10)->firstOrFail();
    $class11 = SchoolClass::query()->where('grade_level', 11)->firstOrFail();

    $templateRes = $this->actingAs($admin)
        ->get(route('admin.users.members.template', ['position' => 'student']));
    $templateRes->assertOk();

    $tmp = tempnam(sys_get_temp_dir(), 'tpl_exp_').'.xlsx';
    file_put_contents($tmp, $templateRes->streamedContent());
    $book = IOFactory::load($tmp);
    @unlink($tmp);

    expect($book->getSheet(0)->getCell('E1')->getValue())->toBe('tanggal_expired');

    // Manual add without custom date -> auto +3 years
    $this->actingAs($admin)
        ->post(route('admin.users.members.store'), [
            'position_code' => 'student',
            'identity_number' => '120001',
            'name' => 'Siswa Manual',
            'class_id' => $class10->id,
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']));

    $manualMember = SchoolMember::query()->where('identity_number', '120001')->firstOrFail();
    $expectedThreeYears = StudentExpirationService::defaultExpiration();
    expect($manualMember->expires_at?->toDateTimeString())->toBe($expectedThreeYears->toDateTimeString());

    // Excel import with custom tanggal_expired + blank tanggal_expired + invalid format
    $file = createExpirationImportSpreadsheet('students_exp.xlsx', [
        ['nis', 'nama_lengkap', 'kelas', 'jurusan', 'tanggal_expired'],
        ['120002', 'Siswa Custom', $class11->name, $class11->major->code, '2029-12-31'],
        ['120003', 'Siswa Default', $class11->name, $class11->major->code, ''],
        ['120004', 'Siswa Salah Tanggal', $class11->name, $class11->major->code, 'not-a-date'],
    ]);

    $this->actingAs($admin)
        ->post(route('admin.users.members.import'), [
            'position_code' => 'student',
            'file' => $file,
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']));

    $customMember = SchoolMember::query()->where('identity_number', '120002')->firstOrFail();
    $defaultMember = SchoolMember::query()->where('identity_number', '120003')->firstOrFail();
    $invalidMember = SchoolMember::query()->where('identity_number', '120004')->first();

    expect($customMember->expires_at?->format('Y-m-d'))->toBe('2029-12-31')
        ->and($defaultMember->expires_at?->toDateTimeString())->toBe(StudentExpirationService::defaultExpiration()->toDateTimeString())
        ->and($invalidMember)->toBeNull();
});

test('graduated or expired student cannot lookup NIS or register and active student inherits expires_at', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $studentPosition = Position::query()->where('code', Position::STUDENT)->firstOrFail();
    $class12 = SchoolClass::query()->where('grade_level', 12)->firstOrFail();

    $expiredMember = SchoolMember::factory()->student($class12)->graduated()->create([
        'identity_number' => '129901',
        'name' => 'Alumni Lulus',
    ]);

    $this->postJson(route('register.lookup'), [
        'position_id' => $studentPosition->id,
        'identity_number' => $expiredMember->identity_number,
    ])->assertUnprocessable()
        ->assertJsonPath('status', 'expired');

    $this->post(route('register'), [
        'position_id' => $studentPosition->id,
        'identity_number' => $expiredMember->identity_number,
        'email' => 'alumni@school.test',
        'phone' => '081234567890',
        'password' => 'Password!12345',
        'password_confirmation' => 'Password!12345',
    ])->assertSessionHasErrors('identity_number');

    expect(User::query()->where('email', 'alumni@school.test')->exists())->toBeFalse();

    $futureExpiry = now()->addYear()->endOfDay();
    $activeMember = SchoolMember::factory()->student($class12)->create([
        'identity_number' => '129902',
        'name' => 'Siswa Aktif',
        'expires_at' => $futureExpiry,
    ]);

    $this->post(route('register'), [
        'position_id' => $studentPosition->id,
        'identity_number' => $activeMember->identity_number,
        'email' => 'siswaaktif@school.test',
        'phone' => '081234567891',
        'password' => 'Password!12345',
        'password_confirmation' => 'Password!12345',
    ])->assertRedirect();

    $createdUser = User::query()->where('email', 'siswaaktif@school.test')->firstOrFail();
    expect($createdUser->expires_at?->toDateTimeString())->toBe($futureExpiry->toDateTimeString());

    // Student member with null expires_at automatically gets 3-year expiry upon activation
    $unexpiredNullMember = SchoolMember::factory()->student($class12)->create([
        'identity_number' => '129903',
        'name' => 'Siswa Tiga Tahun',
        'expires_at' => null,
    ]);

    $this->post(route('register'), [
        'position_id' => $studentPosition->id,
        'identity_number' => $unexpiredNullMember->identity_number,
        'email' => 'tigatahun@school.test',
        'phone' => '081234567892',
        'password' => 'Password!12345',
        'password_confirmation' => 'Password!12345',
    ])->assertRedirect();

    $threeYearUser = User::query()->where('email', 'tigatahun@school.test')->firstOrFail();
    $unexpiredNullMember->refresh();
    $expectedThreeYears = StudentExpirationService::defaultExpiration();
    expect($threeYearUser->expires_at?->toDateTimeString())->toBe($expectedThreeYears->toDateTimeString())
        ->and($unexpiredNullMember->expires_at?->toDateTimeString())->toBe($expectedThreeYears->toDateTimeString());
});

test('expired student cannot login via email or NIS and active sessions are logged out by middleware', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $class12 = SchoolClass::query()->where('grade_level', 12)->firstOrFail();

    $student = User::factory()->create([
        'role' => UserRole::Buyer,
        'email' => 'lulus@school.test',
        'password' => Hash::make('Password!12345'),
        'expires_at' => now()->subMinute(),
    ]);

    SchoolMember::factory()->student($class12)->claimedBy($student)->graduated()->create([
        'identity_number' => '120777',
        'name' => 'Siswa Lulus',
    ]);

    $this->post(route('login'), [
        'email' => 'lulus@school.test',
        'password' => 'Password!12345',
    ])->assertSessionHasErrors('email');
    $this->assertGuest();

    $this->post(route('login'), [
        'email' => '120777',
        'password' => 'Password!12345',
    ])->assertSessionHasErrors('email');
    $this->assertGuest();

    // If user already holds a session when account expires, EnsureAccountNotExpired logs them out
    $this->actingAs($student)
        ->get(route('orders.index'))
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('email');
    $this->assertGuest();

    $this->actingAs($student)
        ->getJson(route('chats.index'))
        ->assertForbidden()
        ->assertJsonPath('message', StudentExpirationService::EXPIRED_MESSAGE);
    $this->assertGuest();
});

test('graduated student seller products are hidden from catalog, product detail, and cart', function () {
    $category = Category::factory()->create(['name' => 'Makanan', 'slug' => 'makanan']);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $graduatedSeller = User::factory()->create([
        'role' => UserRole::Seller,
        'expires_at' => now()->subHour(),
    ]);
    $activeSeller = User::factory()->create([
        'role' => UserRole::Seller,
        'expires_at' => now()->addMonths(6),
    ]);

    $expiredProduct = Product::factory()->create([
        'seller_id' => $graduatedSeller->id,
        'category_id' => $category->id,
        'name' => 'Produk Alumni',
        'slug' => 'produk-alumni',
        'status' => ProductStatus::Approved,
        'stock' => 10,
    ]);

    $activeProduct = Product::factory()->create([
        'seller_id' => $activeSeller->id,
        'category_id' => $category->id,
        'name' => 'Produk Aktif',
        'slug' => 'produk-aktif',
        'status' => ProductStatus::Approved,
        'stock' => 10,
    ]);

    $this->get(route('catalog.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('products.data', function ($items) use ($expiredProduct, $activeProduct): bool {
                $slugs = collect($items)->pluck('slug')->all();

                return ! in_array($expiredProduct->slug, $slugs, true)
                    && in_array($activeProduct->slug, $slugs, true);
            }));

    $this->get(route('catalog.show', $expiredProduct))->assertNotFound();

    $this->actingAs($buyer)
        ->post(route('cart.items.store', $expiredProduct), ['quantity' => 1])
        ->assertSessionHasErrors('cart');
});

test('admin can graduate individual or bulk students, filter expired tab, and reactivate accounts', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $class12A = SchoolClass::query()->where('grade_level', 12)->orderBy('id')->firstOrFail();
    $class11 = SchoolClass::query()->where('grade_level', 11)->firstOrFail();

    $student12AUser = User::factory()->create([
        'role' => UserRole::Buyer,
        'password' => Hash::make('Password!12345'),
        'expires_at' => now()->addMonths(3),
    ]);
    $student12A = SchoolMember::factory()->student($class12A)->claimedBy($student12AUser)->create([
        'identity_number' => '120010',
        'name' => 'Lulusan Satu',
        'expires_at' => now()->addMonths(3),
    ]);

    $student12B = SchoolMember::factory()->student($class12A)->create([
        'identity_number' => '120011',
        'name' => 'Lulusan Dua',
        'expires_at' => now()->addMonths(3),
    ]);

    $student11 = SchoolMember::factory()->student($class11)->create([
        'identity_number' => '110010',
        'name' => 'Siswa Kelas Sebelas',
        'expires_at' => now()->addYear(),
    ]);

    // Individual graduate
    $this->actingAs($admin)
        ->post(route('admin.users.members.graduate', $student12A))
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']));

    $student12A->refresh();
    $student12AUser->refresh();
    expect($student12A->isGraduated())->toBeTrue()
        ->and($student12A->isExpired())->toBeTrue()
        ->and($student12AUser->isExpired())->toBeTrue();

    // Bulk graduate all active grade 12 -> should graduate student12B (not student12A already graduated, not student11)
    $this->actingAs($admin)
        ->post(route('admin.users.members.graduate-bulk'), [
            'scope' => 'grade_12',
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']))
        ->assertSessionHas('success');

    $student12B->refresh();
    $student11->refresh();
    expect($student12B->isExpired())->toBeTrue()
        ->and($student11->isExpired())->toBeFalse();

    // Admin can filter tab=student by status=expired
    $this->actingAs($admin)
        ->get(route('admin.users.index', ['tab' => 'student', 'status' => 'expired']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('tab', 'student')
            ->has('members.data', 2)
            ->where('graduationStats.expired_student_count', 2));

    // Reactivate student12A by extending expiration date
    $newDate = now()->addMonths(6)->format('Y-m-d');
    $this->actingAs($admin)
        ->patch(route('admin.users.members.expiration.update', $student12A), [
            'expires_at' => $newDate,
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']));

    $student12A->refresh();
    $student12AUser->refresh();
    expect($student12A->isExpired())->toBeFalse()
        ->and($student12A->isGraduated())->toBeFalse()
        ->and($student12AUser->isExpired())->toBeFalse();

    // Reactivated student can log in again
    auth()->logout();
    session()->flush();

    $this->post(route('login'), [
        'email' => $student12AUser->email,
        'password' => 'Password!12345',
    ])->assertRedirect();
    $this->assertAuthenticatedAs($student12AUser);
});

test('non admin users cannot access graduation endpoints and teachers cannot be graduated', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $class12 = SchoolClass::query()->where('grade_level', 12)->firstOrFail();

    $student = SchoolMember::factory()->student($class12)->create();
    $teacher = SchoolMember::factory()->teacher()->create();

    $this->actingAs($buyer)
        ->post(route('admin.users.members.graduate', $student))
        ->assertForbidden();
    $this->actingAs($buyer)
        ->patch(route('admin.users.members.expiration.update', $student), ['expires_at' => null])
        ->assertForbidden();
    $this->actingAs($buyer)
        ->post(route('admin.users.members.graduate-bulk'), ['scope' => 'grade_12'])
        ->assertForbidden();

    $this->actingAs($admin)
        ->post(route('admin.users.members.graduate', $teacher))
        ->assertRedirect(route('admin.users.index', ['tab' => 'teacher']))
        ->assertSessionHas('error');

    expect($teacher->fresh()->isExpired())->toBeFalse();
});

test('students:expire-graduated command backfills 3-year accounts, sets graduated_at, and clears sessions', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $studentPosition = Position::query()->where('code', Position::STUDENT)->firstOrFail();
    $class12 = SchoolClass::query()->where('grade_level', 12)->firstOrFail();

    $expiredUser = User::factory()->create([
        'role' => UserRole::Buyer,
        'expires_at' => now()->subDay(),
        'remember_token' => 'stale-remember-token',
    ]);

    $member = SchoolMember::factory()->student($class12)->claimedBy($expiredUser)->create([
        'expires_at' => now()->subDay(),
        'graduated_at' => null,
    ]);

    // Older student created 3+ years ago without explicit expires_at is also automatically expired
    $threeYearsOldUser = User::factory()->create([
        'role' => UserRole::Buyer,
        'position_id' => $studentPosition->id,
        'expires_at' => null,
        'created_at' => now()->subYears(3)->subDay(),
    ]);
    $threeYearsOldMember = SchoolMember::factory()->student($class12)->claimedBy($threeYearsOldUser)->create([
        'expires_at' => null,
        'graduated_at' => null,
        'created_at' => now()->subYears(3)->subDay(),
    ]);

    if (Schema::hasTable('sessions')) {
        DB::table('sessions')->insert([
            'id' => 'expired-student-session',
            'user_id' => $expiredUser->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'Pest',
            'payload' => base64_encode('test'),
            'last_activity' => time(),
        ]);
    }

    $this->artisan('students:expire-graduated')->assertSuccessful();

    $member->refresh();
    $expiredUser->refresh();
    $threeYearsOldMember->refresh();
    $threeYearsOldUser->refresh();

    expect($member->graduated_at)->not->toBeNull()
        ->and($expiredUser->remember_token)->toBeNull()
        ->and($threeYearsOldMember->isExpired())->toBeTrue()
        ->and($threeYearsOldMember->graduated_at)->not->toBeNull()
        ->and($threeYearsOldUser->isExpired())->toBeTrue();

    if (Schema::hasTable('sessions')) {
        expect(DB::table('sessions')->where('user_id', $expiredUser->id)->exists())->toBeFalse();
    }
});
