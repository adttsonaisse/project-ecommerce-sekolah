<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\MajorGroup;
use App\Models\Position;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\User;
use App\Services\SchoolMemberImportService;
use App\Services\SchoolMemberTemplateService;
use App\Services\StudentExpirationService;
use App\Support\AccountPassword;
use App\Support\TableDownload;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminUserController extends Controller
{
    private const array STAFF_ROLES = [
        UserRole::Admin,
        UserRole::AdminJurusan,
        UserRole::PicketOfficer,
    ];

    private const array EXPORT_COLUMNS = [
        'name' => 'Nama',
        'identity' => 'NIS / NIP',
        'class' => 'Kelas',
        'email' => 'Email',
        'phone' => 'No. HP',
        'status' => 'Status',
        'role' => 'Peran',
    ];

    public function index(Request $request): Response
    {
        $validated = $request->validate([
            'tab' => ['nullable', Rule::in(['student', 'teacher', 'staff'])],
            'q' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(['active', 'pending', 'expired'])],
            'class_id' => ['nullable', 'integer', 'exists:classes,id'],
            'role' => ['nullable', Rule::enum(UserRole::class)],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $tab = (string) ($validated['tab'] ?? 'student');
        $search = $validated['q'] ?? null;
        $status = $validated['status'] ?? null;
        $classId = isset($validated['class_id']) ? (int) $validated['class_id'] : null;
        $role = $validated['role'] ?? null;

        $studentPositionId = Position::query()->where('code', Position::STUDENT)->value('id');
        $teacherPositionId = Position::query()->where('code', Position::TEACHER)->value('id');

        $staffRoles = self::STAFF_ROLES;
        $staffRoleValues = array_map(fn (UserRole $item) => $item->value, $staffRoles);

        $counts = [
            'student' => $studentPositionId !== null
                ? SchoolMember::query()->where('position_id', (int) $studentPositionId)->count()
                : 0,
            'teacher' => $teacherPositionId !== null
                ? SchoolMember::query()->where('position_id', (int) $teacherPositionId)->count()
                : 0,
            'staff' => User::query()->whereIn('role', $staffRoleValues)->count(),
        ];

        $members = null;
        $staffUsers = null;

        if ($tab === 'student' || $tab === 'teacher') {
            $memberQuery = $this->memberQuery($tab, $tab === 'student' ? $studentPositionId : $teacherPositionId, $validated);

            $paginatedMembers = $memberQuery
                ->orderByRaw('CASE WHEN user_id IS NULL THEN 1 ELSE 0 END ASC')
                ->latest('id')
                ->paginate(15)
                ->withQueryString();

            $members = $paginatedMembers->through(function (SchoolMember $member): array {
                $linkedUser = $member->user;
                $schoolClass = $member->schoolClass;

                return [
                    'id' => $member->id,
                    'identity_number' => $member->identity_number,
                    'name' => $member->name,
                    'is_activated' => $member->isActivated(),
                    'is_expired' => $member->isExpired(),
                    'is_graduated' => $member->isGraduated(),
                    'expires_at' => $member->expires_at?->toIso8601String(),
                    'expires_date' => $member->expires_at?->format('Y-m-d'),
                    'graduated_at' => $member->graduated_at?->toIso8601String(),
                    'school_class' => $schoolClass !== null ? [
                        'id' => $schoolClass->id,
                        'name' => $schoolClass->name,
                        'grade_level' => $schoolClass->grade_level,
                        'major_code' => $schoolClass->major->code,
                        'major_name' => $schoolClass->major->name,
                    ] : null,
                    'user' => $linkedUser !== null ? [
                        'id' => $linkedUser->id,
                        'email' => $linkedUser->email,
                        'phone' => $linkedUser->phone,
                        'role' => [
                            'code' => $linkedUser->role->value,
                            'label' => $linkedUser->role->label(),
                        ],
                        'products_count' => (int) ($linkedUser->products_count ?? 0),
                        'orders_count' => (int) ($linkedUser->orders_count ?? 0),
                        'created_at' => $linkedUser->created_at?->toIso8601String(),
                    ] : null,
                    'created_at' => $member->created_at?->toIso8601String(),
                ];
            });
        } else {
            $staffQuery = $this->staffQuery($validated);

            $paginatedStaff = $staffQuery->latest()->paginate(15)->withQueryString();

            $staffUsers = $paginatedStaff->through(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => [
                    'code' => $user->role->value,
                    'label' => $user->role->label(),
                ],
                'major_group_id' => $user->major_group_id,
                'products_count' => (int) ($user->products_count ?? 0),
                'orders_count' => (int) ($user->orders_count ?? 0),
                'created_at' => $user->created_at?->toIso8601String(),
            ]);
        }

        $classes = SchoolClass::query()
            ->with('major')
            ->orderBy('grade_level')
            ->orderBy('name')
            ->get()
            ->map(fn (SchoolClass $schoolClass): array => [
                'id' => $schoolClass->id,
                'name' => $schoolClass->name,
                'grade_level' => $schoolClass->grade_level,
                'major_code' => $schoolClass->major->code,
                'major_name' => $schoolClass->major->name,
            ]);

        $grade12ActiveCount = $studentPositionId !== null
            ? SchoolMember::query()
                ->where('position_id', (int) $studentPositionId)
                ->whereNull('graduated_at')
                ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
                ->whereHas('schoolClass', fn ($q) => $q->where('grade_level', 12))
                ->count()
            : 0;

        $expiredStudentCount = $studentPositionId !== null
            ? SchoolMember::query()
                ->where('position_id', (int) $studentPositionId)
                ->where(fn ($q) => $q
                    ->whereNotNull('graduated_at')
                    ->orWhere(fn ($sub) => $sub
                        ->whereNotNull('expires_at')
                        ->where('expires_at', '<=', now())))
                ->count()
            : 0;

        return Inertia::render('admin/users/index', [
            'tab' => $tab,
            'counts' => $counts,
            'temporaryPassword' => $request->session()->get('temporary_password'),
            'graduationStats' => [
                'grade12_active_count' => $grade12ActiveCount,
                'expired_student_count' => $expiredStudentCount,
            ],
            'members' => $members,
            'users' => $staffUsers,
            'classes' => $classes,
            'departments' => MajorGroup::options(),
            'staffRoles' => array_map(
                fn (UserRole $item) => ['code' => $item->value, 'name' => $item->label()],
                $staffRoles,
            ),
            'memberRoles' => array_map(
                fn (UserRole $item) => ['code' => $item->value, 'name' => $item->label()],
                [UserRole::Buyer, UserRole::Seller],
            ),
            'filters' => [
                'q' => $search ?? '',
                'status' => $status ?? '',
                'class_id' => $classId !== null ? (string) $classId : '',
                'role' => $role ?? '',
            ],
        ]);
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return Builder<SchoolMember>
     */
    private function memberQuery(string $tab, mixed $activePositionId, array $filters): Builder
    {
        $search = $filters['q'] ?? null;
        $status = $filters['status'] ?? null;
        $classId = isset($filters['class_id']) ? (int) $filters['class_id'] : null;
        $role = $filters['role'] ?? null;

        $memberQuery = SchoolMember::query()
            ->with([
                'schoolClass.major',
                'user' => fn ($query) => $query->withCount(['products', 'orders']),
            ]);

        if ($activePositionId !== null) {
            $memberQuery->where('position_id', (int) $activePositionId);
        } else {
            $memberQuery->whereRaw('1 = 0');
        }

        if ($search !== null && $search !== '') {
            $escaped = addcslashes($search, '%_\\');
            $memberQuery->where(function ($q) use ($escaped): void {
                $q->where('name', 'like', "%{$escaped}%")
                    ->orWhere('identity_number', 'like', "%{$escaped}%")
                    ->orWhereHas('user', fn ($userQuery) => $userQuery->where('email', 'like', "%{$escaped}%"));
            });
        }

        if ($status === 'active') {
            $memberQuery
                ->whereNotNull('user_id')
                ->whereNull('graduated_at')
                ->where(fn ($q) => $q
                    ->whereNull('expires_at')
                    ->orWhere('expires_at', '>', now()));
        } elseif ($status === 'pending') {
            $memberQuery
                ->whereNull('user_id')
                ->whereNull('graduated_at')
                ->where(fn ($q) => $q
                    ->whereNull('expires_at')
                    ->orWhere('expires_at', '>', now()));
        } elseif ($status === 'expired') {
            $memberQuery->where(fn ($q) => $q
                ->whereNotNull('graduated_at')
                ->orWhere(fn ($sub) => $sub
                    ->whereNotNull('expires_at')
                    ->where('expires_at', '<=', now())));
        }

        if ($tab === 'student' && $classId !== null) {
            $memberQuery->where('class_id', $classId);
        }

        if ($role !== null && $role !== '') {
            $memberQuery->whereHas('user', fn ($userQuery) => $userQuery->where('role', $role));
        }

        return $memberQuery;
    }

    /**
     * @param  array<string, mixed>  $filters
     * @return Builder<User>
     */
    private function staffQuery(array $filters): Builder
    {
        $search = $filters['q'] ?? null;
        $role = $filters['role'] ?? null;

        $staffQuery = User::query()
            ->withCount(['products', 'orders'])
            ->whereIn('role', array_map(fn (UserRole $item) => $item->value, self::STAFF_ROLES));

        if ($search !== null && $search !== '') {
            $escaped = addcslashes($search, '%_\\');
            $staffQuery->where(function ($q) use ($escaped): void {
                $q->where('name', 'like', "%{$escaped}%")
                    ->orWhere('email', 'like', "%{$escaped}%");
            });
        }

        if ($role !== null && $role !== '') {
            $staffQuery->where('role', $role);
        }

        return $staffQuery;
    }

    public function resetPassword(Request $request, User $user): RedirectResponse
    {
        // Admins keep their own way back in, so one can not take over another.
        abort_if($user->role === UserRole::Admin, 403);

        return AccountPassword::reset($request, $user);
    }

    /**
     * Decides which department's students an admin jurusan may see.
     */
    public function updateDepartment(Request $request, User $user): RedirectResponse
    {
        abort_unless($user->role === UserRole::AdminJurusan, 404);

        $validated = $request->validate([
            'major_group_id' => ['required', 'integer', 'exists:major_groups,id'],
        ]);

        $user->major_group_id = (int) $validated['major_group_id'];
        $user->save();

        return back()->with('success', "Jurusan {$user->name} diperbarui.");
    }

    public function export(Request $request): StreamedResponse
    {
        $validated = $request->validate([
            'tab' => ['required', Rule::in(['student', 'teacher', 'staff'])],
            'q' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(['active', 'pending', 'expired'])],
            'class_id' => ['nullable', 'integer', 'exists:classes,id'],
            'role' => ['nullable', Rule::enum(UserRole::class)],
            'columns' => ['required', 'array'],
            'columns.*' => [Rule::in(array_keys(self::EXPORT_COLUMNS))],
            'format' => ['nullable', 'in:xlsx,csv'],
        ]);

        $tab = (string) $validated['tab'];
        $columns = array_values(array_intersect(array_keys(self::EXPORT_COLUMNS), $validated['columns']));

        if ($tab === 'staff') {
            $rows = $this->staffQuery($validated)->latest()->get()->map(fn (User $user): array => [
                'name' => $user->name,
                'identity' => null,
                'class' => null,
                'email' => $user->email,
                'phone' => $user->phone,
                'status' => 'Aktif',
                'role' => $user->role->label(),
            ]);
        } else {
            $positionId = Position::query()
                ->where('code', $tab === 'student' ? Position::STUDENT : Position::TEACHER)
                ->value('id');

            $rows = $this->memberQuery($tab, $positionId, $validated)->orderBy('name')->get()
                ->map(fn (SchoolMember $member): array => [
                    'name' => $member->name,
                    // As text, or Excel drops the leading zeros.
                    'identity' => $member->identity_number,
                    'class' => $member->schoolClass?->name,
                    'email' => $member->user?->email,
                    'phone' => $member->user?->phone,
                    'status' => match (true) {
                        $member->isGraduated() => 'Lulus',
                        $member->isExpired() => 'Kedaluwarsa',
                        $member->isActivated() => 'Aktif',
                        default => 'Belum aktivasi',
                    },
                    'role' => $member->user?->role->label(),
                ]);
        }

        return TableDownload::make(
            'export-pengguna',
            $validated['format'] ?? 'xlsx',
            array_map(fn (string $column): string => self::EXPORT_COLUMNS[$column], $columns),
            array_values($rows->map(fn (array $row): array => array_map(
                fn (string $column): ?string => $row[$column],
                $columns,
            ))->all()),
        );
    }

    public function storeMember(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'position_code' => ['required', Rule::in([Position::STUDENT, Position::TEACHER])],
            'identity_number' => ['required', 'string', 'max:64', 'regex:/^[A-Za-z0-9._\-\s]{3,64}$/'],
            'name' => ['required', 'string', 'min:3', 'max:255'],
            'class_id' => ['required_if:position_code,'.Position::STUDENT, 'nullable', 'integer', 'exists:classes,id'],
            'expires_at' => ['nullable', 'date'],
        ]);

        /** @var Position $position */
        $position = Position::query()
            ->where('code', $validated['position_code'])
            ->firstOrFail();

        $isStudent = $position->code === Position::STUDENT;
        $identityLabel = $isStudent ? 'NIS' : 'NIP';
        $normalizedIdentity = SchoolMember::normalizeIdentityNumber((string) $validated['identity_number']);

        if (strlen($normalizedIdentity) < 3) {
            throw ValidationException::withMessages([
                'identity_number' => "{$identityLabel} minimal 3 karakter.",
            ]);
        }

        $exists = SchoolMember::query()
            ->where('position_id', $position->id)
            ->where('identity_number', $normalizedIdentity)
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'identity_number' => "{$identityLabel} {$normalizedIdentity} sudah terdaftar.",
            ]);
        }

        $member = new SchoolMember([
            'position_id' => $position->id,
            'identity_number' => $normalizedIdentity,
            'name' => trim((string) $validated['name']),
            'class_id' => $isStudent ? (int) $validated['class_id'] : null,
        ]);

        if ($isStudent) {
            $rawExpiresAt = $validated['expires_at'] ?? null;
            $expiresAt = is_string($rawExpiresAt) && trim($rawExpiresAt) !== ''
                ? Carbon::parse($rawExpiresAt)->endOfDay()
                : StudentExpirationService::defaultExpiration();

            $member->expires_at = $expiresAt;

            if ($expiresAt->lessThanOrEqualTo(now())) {
                $member->graduated_at = Carbon::instance(now());
            }
        }

        $member->save();

        return to_route('admin.users.index', ['tab' => $position->code])
            ->with('success', ($isStudent ? 'Data siswa' : 'Data guru').' berhasil ditambahkan.');
    }

    public function graduateMember(
        SchoolMember $schoolMember,
        StudentExpirationService $expirationService,
    ): RedirectResponse {
        $schoolMember->loadMissing('position');

        if ($schoolMember->position->code !== Position::STUDENT) {
            return to_route('admin.users.index', ['tab' => Position::TEACHER])
                ->with('error', 'Hanya akun siswa yang memiliki status kelulusan.');
        }

        $expirationService->graduateMember($schoolMember);

        return to_route('admin.users.index', ['tab' => Position::STUDENT])
            ->with('success', "Akun siswa {$schoolMember->name} ditandai lulus dan dinonaktifkan.");
    }

    public function updateMemberExpiration(
        Request $request,
        SchoolMember $schoolMember,
        StudentExpirationService $expirationService,
    ): RedirectResponse {
        $schoolMember->loadMissing('position');

        if ($schoolMember->position->code !== Position::STUDENT) {
            return to_route('admin.users.index', ['tab' => Position::TEACHER])
                ->with('error', 'Pengaturan masa berlaku hanya berlaku untuk akun siswa.');
        }

        $validated = $request->validate([
            'expires_at' => ['nullable', 'date'],
        ]);

        $rawDate = $validated['expires_at'] ?? null;
        $expiresAt = is_string($rawDate) && trim($rawDate) !== ''
            ? Carbon::parse($rawDate)
            : null;

        $expirationService->updateExpiration($schoolMember, $expiresAt);

        $message = $expiresAt === null
            ? "Masa berlaku akun {$schoolMember->name} dihapus (aktif tanpa batas tanggal)."
            : ($expiresAt->endOfDay()->lessThanOrEqualTo(now())
                ? "Akun {$schoolMember->name} ditandai kedaluwarsa."
                : "Masa berlaku akun {$schoolMember->name} diperbarui hingga {$expiresAt->format('d M Y')}.");

        return to_route('admin.users.index', ['tab' => Position::STUDENT])
            ->with('success', $message);
    }

    public function graduateBulk(
        Request $request,
        StudentExpirationService $expirationService,
    ): RedirectResponse {
        $validated = $request->validate([
            'scope' => ['required', Rule::in(['grade_12', 'class'])],
            'class_id' => ['required_if:scope,class', 'nullable', 'integer', 'exists:classes,id'],
        ]);

        $classId = $validated['scope'] === 'class' ? (int) $validated['class_id'] : null;
        $count = $expirationService->graduateBulk($classId, 12);

        if ($count === 0) {
            return to_route('admin.users.index', ['tab' => Position::STUDENT])
                ->with('error', 'Tidak ada siswa aktif yang memenuhi kriteria kelulusan tersebut.');
        }

        return to_route('admin.users.index', ['tab' => Position::STUDENT])
            ->with('success', "{$count} siswa berhasil diluluskan dan masa berlaku akunnya diakhiri.");
    }

    public function destroyMember(SchoolMember $schoolMember): RedirectResponse
    {
        $schoolMember->loadMissing('position');
        $tab = $schoolMember->position->code === Position::TEACHER
            ? Position::TEACHER
            : Position::STUDENT;

        if ($schoolMember->isActivated()) {
            return to_route('admin.users.index', ['tab' => $tab])
                ->with('error', 'Data yang sudah memiliki akun aktif tidak dapat dihapus.');
        }

        $schoolMember->delete();

        return to_route('admin.users.index', ['tab' => $tab])
            ->with('success', 'Data berhasil dihapus.');
    }

    public function downloadTemplate(string $position, SchoolMemberTemplateService $templateService): StreamedResponse
    {
        abort_unless(in_array($position, [Position::STUDENT, Position::TEACHER], true), 404);

        return $templateService->streamResponse($position);
    }

    /**
     * Check a file before importing it.
     */
    public function previewImport(Request $request, SchoolMemberImportService $importService): JsonResponse
    {
        [$file, $position] = $this->importRequest($request);

        return response()->json($importService->preview($file, $position));
    }

    /**
     * @return array{UploadedFile, Position}
     */
    private function importRequest(Request $request): array
    {
        $validated = $request->validate([
            'position_code' => ['required', Rule::in([Position::STUDENT, Position::TEACHER])],
            'file' => ['required', 'file', 'mimes:xlsx,xls,csv,txt', 'max:5120'],
        ]);

        /** @var Position $position */
        $position = Position::query()
            ->where('code', $validated['position_code'])
            ->firstOrFail();

        /** @var UploadedFile $file */
        $file = $request->file('file');

        return [$file, $position];
    }

    public function importMembers(Request $request, SchoolMemberImportService $importService): RedirectResponse
    {
        [$file, $position] = $this->importRequest($request);
        $summary = $importService->import($file, $position);

        return to_route('admin.users.index', ['tab' => $position->code])
            ->with('success', "Import selesai: {$summary['created']} baru, {$summary['updated']} diperbarui, {$summary['skipped']} dilewati.")
            ->with('import_summary', [
                'position_code' => $position->code,
                ...$summary,
            ]);
    }

    public function createAdminJurusan(): Response
    {
        return Inertia::render('admin/users/create-admin-jurusan', [
            'departments' => MajorGroup::options(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class)],
            'password' => ['required', 'confirmed', Password::defaults()],
            'role' => ['required', Rule::enum(UserRole::class), 'in:'.UserRole::AdminJurusan->value],
            'major_group_id' => ['required', 'integer', 'exists:major_groups,id'],
        ]);

        try {
            // Role is not mass-assignable; set it explicitly after validation.
            $user = new User([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
            ]);
            $user->role = $validated['role'] instanceof UserRole
                ? $validated['role']
                : UserRole::from($validated['role']);
            $user->major_group_id = (int) $validated['major_group_id'];
            $user->save();
        } catch (UniqueConstraintViolationException) {
            Validator::make($validated, [
                'email' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class)],
            ])->validate();
        }

        return to_route('admin.users.create-admin-jurusan')
            ->with('success', 'Akun admin jurusan berhasil dibuat.');
    }
}
