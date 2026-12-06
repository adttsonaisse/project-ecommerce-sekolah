<?php

use App\Enums\UserRole;
use App\Models\Position;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\User;
use Database\Seeders\SchoolReferenceSeeder;
use Illuminate\Http\UploadedFile;
use Inertia\Testing\AssertableInertia as Assert;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

function createUploadedSpreadsheet(string $filename, array $rows, string $sheetTitle = 'Data'): UploadedFile
{
    $spreadsheet = new Spreadsheet;
    $sheet = $spreadsheet->getActiveSheet();
    $sheet->setTitle($sheetTitle);

    foreach ($rows as $rowIndex => $rowValues) {
        foreach ($rowValues as $colIndex => $value) {
            $columnLetter = Coordinate::stringFromColumnIndex($colIndex + 1);
            $sheet->setCellValue("{$columnLetter}".($rowIndex + 1), $value);
        }
    }

    $tempPath = tempnam(sys_get_temp_dir(), 'educart_excel_');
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

test('admin can view student, teacher, and staff tabs with filters and counts', function () {
    $this->seed(SchoolReferenceSeeder::class);

    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $buyer = User::factory()->create(['role' => UserRole::Buyer, 'email' => 'siti@educart.test']);

    $classes = SchoolClass::query()->with('major')->orderBy('grade_level')->get();
    $firstClass = $classes->firstOrFail();
    $otherClass = SchoolClass::query()->where('id', '!=', $firstClass->id)->firstOrFail();

    SchoolMember::factory()->student($firstClass)->create([
        'identity_number' => '1024001',
        'name' => 'Budi Santoso',
    ]);
    SchoolMember::factory()->student($otherClass)->claimedBy($buyer)->create([
        'identity_number' => '1024002',
        'name' => 'Siti Aminah',
    ]);
    SchoolMember::factory()->teacher()->create([
        'identity_number' => '198501012010011001',
        'name' => 'Pak Ahmad',
    ]);

    // Default tab: student
    $this->actingAs($admin)
        ->get(route('admin.users.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/users/index')
            ->where('tab', 'student')
            ->where('counts.student', 2)
            ->where('counts.teacher', 1)
            ->where('counts.staff', 1)
            ->has('members.data', 2),
        );

    // Filter student by status=pending and q
    $this->actingAs($admin)
        ->get(route('admin.users.index', [
            'tab' => 'student',
            'status' => 'pending',
            'q' => '1024001',
            'class_id' => $firstClass->id,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('tab', 'student')
            ->has('members.data', 1)
            ->where('members.data.0.identity_number', '1024001')
            ->where('members.data.0.is_activated', false),
        );

    // Teacher tab
    $this->actingAs($admin)
        ->get(route('admin.users.index', ['tab' => 'teacher']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('tab', 'teacher')
            ->has('members.data', 1)
            ->where('members.data.0.identity_number', '198501012010011001'),
        );
});

test('admin can download student and teacher excel templates', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $studentResponse = $this->actingAs($admin)
        ->get(route('admin.users.members.template', ['position' => 'student']));

    $studentResponse->assertOk();
    $studentContent = $studentResponse->streamedContent();

    $tmpStudent = tempnam(sys_get_temp_dir(), 'tpl_s_').'.xlsx';
    file_put_contents($tmpStudent, $studentContent);
    $studentBook = IOFactory::load($tmpStudent);
    @unlink($tmpStudent);

    expect($studentBook->getSheetCount())->toBe(2)
        ->and($studentBook->getSheet(0)->getCell('A1')->getValue())->toBe('nis')
        ->and($studentBook->getSheet(0)->getCell('B1')->getValue())->toBe('nama_lengkap')
        ->and($studentBook->getSheet(0)->getCell('C1')->getValue())->toBe('kelas')
        ->and($studentBook->getSheet(0)->getCell('D1')->getValue())->toBe('jurusan')
        ->and($studentBook->getSheet(1)->getTitle())->toBe('Referensi Kelas')
        ->and($studentBook->getSheet(1)->getHighestRow())->toBeGreaterThan(1);

    $teacherResponse = $this->actingAs($admin)
        ->get(route('admin.users.members.template', ['position' => 'teacher']));

    $teacherResponse->assertOk();
    $teacherContent = $teacherResponse->streamedContent();

    $tmpTeacher = tempnam(sys_get_temp_dir(), 'tpl_t_').'.xlsx';
    file_put_contents($tmpTeacher, $teacherContent);
    $teacherBook = IOFactory::load($tmpTeacher);
    @unlink($tmpTeacher);

    expect($teacherBook->getSheetCount())->toBe(1)
        ->and($teacherBook->getSheet(0)->getCell('A1')->getValue())->toBe('nip')
        ->and($teacherBook->getSheet(0)->getCell('B1')->getValue())->toBe('nama_lengkap');
});

test('admin can import valid student and teacher excel files', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $classRpl = SchoolClass::query()
        ->where('grade_level', 11)
        ->whereHas('major', fn ($q) => $q->where('code', 'RPL'))
        ->firstOrFail();

    $classPplg = SchoolClass::query()
        ->where('grade_level', 10)
        ->whereHas('major', fn ($q) => $q->where('code', 'PPLG'))
        ->firstOrFail();

    $studentFile = createUploadedSpreadsheet('siswa.xlsx', [
        ['nis', 'nama_lengkap', 'kelas', 'jurusan'],
        ['1024010', 'Andi Wijaya', 'XI', 'rpl'],
        ['1024011', 'Dewi Lestari', '10', 'PPLG'],
    ]);

    $this->actingAs($admin)
        ->post(route('admin.users.members.import'), [
            'position_code' => 'student',
            'file' => $studentFile,
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']))
        ->assertSessionHas('import_summary.created', 2)
        ->assertSessionHas('import_summary.updated', 0)
        ->assertSessionHas('import_summary.skipped', 0);

    $this->assertDatabaseHas('school_members', [
        'identity_number' => '1024010',
        'name' => 'Andi Wijaya',
        'class_id' => $classRpl->id,
        'user_id' => null,
    ]);
    $this->assertDatabaseHas('school_members', [
        'identity_number' => '1024011',
        'name' => 'Dewi Lestari',
        'class_id' => $classPplg->id,
        'user_id' => null,
    ]);

    $teacherFile = createUploadedSpreadsheet('guru.xlsx', [
        ['nip', 'nama_lengkap'],
        ['198501012010011001', 'Drs. Hendra Kusuma'],
    ]);

    $this->actingAs($admin)
        ->post(route('admin.users.members.import'), [
            'position_code' => 'teacher',
            'file' => $teacherFile,
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'teacher']))
        ->assertSessionHas('import_summary.created', 1);

    $this->assertDatabaseHas('school_members', [
        'identity_number' => '198501012010011001',
        'name' => 'Drs. Hendra Kusuma',
        'class_id' => null,
    ]);
});

test('reimporting existing member updates school data and syncs activated user without altering email or password', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $oldClass = SchoolClass::query()
        ->where('grade_level', 10)
        ->whereHas('major', fn ($q) => $q->where('code', 'PPLG'))
        ->firstOrFail();

    $newClass = SchoolClass::query()
        ->where('grade_level', 11)
        ->whereHas('major', fn ($q) => $q->where('code', 'RPL'))
        ->firstOrFail();

    $studentPosition = Position::query()->where('code', Position::STUDENT)->firstOrFail();

    $user = User::factory()->create([
        'name' => 'Nama Lama',
        'email' => 'tetap@educart.test',
        'role' => UserRole::Buyer,
        'position_id' => $studentPosition->id,
        'class_id' => $oldClass->id,
    ]);
    $originalPassword = $user->password;

    $member = SchoolMember::factory()->student($oldClass)->claimedBy($user)->create([
        'identity_number' => '1024099',
        'name' => 'Nama Lama',
    ]);

    $reimportFile = createUploadedSpreadsheet('reimport.xlsx', [
        ['nis', 'nama_lengkap', 'kelas', 'jurusan'],
        ['1024099', 'Nama Baru Lengkap', 'XI', 'RPL'],
    ]);

    $this->actingAs($admin)
        ->post(route('admin.users.members.import'), [
            'position_code' => 'student',
            'file' => $reimportFile,
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']))
        ->assertSessionHas('import_summary.created', 0)
        ->assertSessionHas('import_summary.updated', 1);

    expect($member->fresh()->name)->toBe('Nama Baru Lengkap')
        ->and($member->fresh()->class_id)->toBe($newClass->id)
        ->and($user->fresh()->name)->toBe('Nama Baru Lengkap')
        ->and($user->fresh()->class_id)->toBe($newClass->id)
        ->and($user->fresh()->email)->toBe('tetap@educart.test')
        ->and($user->fresh()->password)->toBe($originalPassword);
});

test('partial excel import saves valid rows and reports invalid rows', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $file = createUploadedSpreadsheet('mixed.xlsx', [
        ['nis', 'nama_lengkap', 'kelas', 'jurusan'],
        ['1024100', 'Siswa Valid', 'XI', 'RPL'],
        ['1024101', 'AB', 'XI', 'RPL'],
        ['1024102', 'Jurusan Salah', 'XI', 'TIDAK_ADA'],
        ['1024100', 'Duplikat NIS', 'XI', 'RPL'],
    ]);

    $this->actingAs($admin)
        ->post(route('admin.users.members.import'), [
            'position_code' => 'student',
            'file' => $file,
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']))
        ->assertSessionHas('import_summary.created', 1)
        ->assertSessionHas('import_summary.skipped', 3);

    $this->assertDatabaseHas('school_members', ['identity_number' => '1024100', 'name' => 'Siswa Valid']);
    $this->assertDatabaseMissing('school_members', ['identity_number' => '1024101']);
    $this->assertDatabaseMissing('school_members', ['identity_number' => '1024102']);
});

test('excel import rejects missing required headers', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);

    $badFile = createUploadedSpreadsheet('bad.xlsx', [
        ['kolom_salah', 'nama'],
        ['1024100', 'Budi'],
    ]);

    $this->actingAs($admin)
        ->from(route('admin.users.index', ['tab' => 'student']))
        ->post(route('admin.users.members.import'), [
            'position_code' => 'student',
            'file' => $badFile,
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']))
        ->assertSessionHasErrors('file');
});

test('admin can manually add and delete unactivated members but cannot delete activated ones', function () {
    $this->seed(SchoolReferenceSeeder::class);
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $schoolClass = SchoolClass::query()->firstOrFail();

    // Add teacher manually
    $this->actingAs($admin)
        ->post(route('admin.users.members.store'), [
            'position_code' => 'teacher',
            'identity_number' => '199001012020121001',
            'name' => 'Guru Baru',
        ])
        ->assertRedirect(route('admin.users.index', ['tab' => 'teacher']));

    $teacherMember = SchoolMember::query()->where('identity_number', '199001012020121001')->firstOrFail();

    // Duplicate NIP rejected
    $this->actingAs($admin)
        ->from(route('admin.users.index', ['tab' => 'teacher']))
        ->post(route('admin.users.members.store'), [
            'position_code' => 'teacher',
            'identity_number' => '199001012020121001',
            'name' => 'Guru Duplikat',
        ])
        ->assertSessionHasErrors('identity_number');

    // Student without class_id rejected
    $this->actingAs($admin)
        ->from(route('admin.users.index', ['tab' => 'student']))
        ->post(route('admin.users.members.store'), [
            'position_code' => 'student',
            'identity_number' => '1024888',
            'name' => 'Siswa Tanpa Kelas',
        ])
        ->assertSessionHasErrors('class_id');

    // Delete unactivated teacher succeeds
    $this->actingAs($admin)
        ->delete(route('admin.users.members.destroy', $teacherMember))
        ->assertRedirect(route('admin.users.index', ['tab' => 'teacher']));

    $this->assertDatabaseMissing('school_members', ['id' => $teacherMember->id]);

    // Activated student cannot be deleted
    $buyer = User::factory()->create(['role' => UserRole::Buyer]);
    $activatedStudent = SchoolMember::factory()->student($schoolClass)->claimedBy($buyer)->create();

    $this->actingAs($admin)
        ->delete(route('admin.users.members.destroy', $activatedStudent))
        ->assertRedirect(route('admin.users.index', ['tab' => 'student']))
        ->assertSessionHas('error');

    $this->assertDatabaseHas('school_members', ['id' => $activatedStudent->id]);
});

test('non admin users cannot access school member management endpoints', function (UserRole $role) {
    $this->seed(SchoolReferenceSeeder::class);
    $user = User::factory()->create(['role' => $role]);
    $member = SchoolMember::factory()->create();

    $this->actingAs($user);

    $this->get(route('admin.users.members.template', ['position' => 'student']))->assertForbidden();
    $this->post(route('admin.users.members.store'), [
        'position_code' => 'teacher',
        'identity_number' => '199001012020121001',
        'name' => 'Guru',
    ])->assertForbidden();
    $this->post(route('admin.users.members.import'), [
        'position_code' => 'teacher',
    ])->assertForbidden();
    $this->delete(route('admin.users.members.destroy', $member))->assertForbidden();
})->with([
    UserRole::Buyer,
    UserRole::Seller,
    UserRole::AdminJurusan,
    UserRole::PicketOfficer,
]);
