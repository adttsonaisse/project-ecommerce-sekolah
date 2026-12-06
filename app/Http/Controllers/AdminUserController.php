<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\Position;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\User;
use App\Services\SchoolMemberImportService;
use App\Services\SchoolMemberTemplateService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminUserController extends Controller
{
    public function index(Request $request): Response
    {
        $validated = $request->validate([
            'tab' => ['nullable', Rule::in(['student', 'teacher', 'staff'])],
            'q' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', Rule::in(['active', 'pending'])],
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

        $staffRoles = [
            UserRole::Admin,
            UserRole::AdminJurusan,
            UserRole::PicketOfficer,
        ];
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
            $activePositionId = $tab === 'student' ? $studentPositionId : $teacherPositionId;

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
                $memberQuery->whereNotNull('user_id');
            } elseif ($status === 'pending') {
                $memberQuery->whereNull('user_id');
            }

            if ($tab === 'student' && $classId !== null) {
                $memberQuery->where('class_id', $classId);
            }

            if ($role !== null && $role !== '') {
                $memberQuery->whereHas('user', fn ($userQuery) => $userQuery->where('role', $role));
            }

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
            $staffQuery = User::query()
                ->withCount(['products', 'orders'])
                ->whereIn('role', $staffRoleValues);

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

            $paginatedStaff = $staffQuery->latest()->paginate(15)->withQueryString();

            $staffUsers = $paginatedStaff->through(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => [
                    'code' => $user->role->value,
                    'label' => $user->role->label(),
                ],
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

        return Inertia::render('admin/users/index', [
            'tab' => $tab,
            'counts' => $counts,
            'members' => $members,
            'users' => $staffUsers,
            'classes' => $classes,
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

    public function storeMember(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'position_code' => ['required', Rule::in([Position::STUDENT, Position::TEACHER])],
            'identity_number' => ['required', 'string', 'max:64', 'regex:/^[A-Za-z0-9._\-\s]{3,64}$/'],
            'name' => ['required', 'string', 'min:3', 'max:255'],
            'class_id' => ['required_if:position_code,'.Position::STUDENT, 'nullable', 'integer', 'exists:classes,id'],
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

        SchoolMember::query()->create([
            'position_id' => $position->id,
            'identity_number' => $normalizedIdentity,
            'name' => trim((string) $validated['name']),
            'class_id' => $isStudent ? (int) $validated['class_id'] : null,
        ]);

        return to_route('admin.users.index', ['tab' => $position->code])
            ->with('success', ($isStudent ? 'Data siswa' : 'Data guru').' berhasil ditambahkan.');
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

    public function importMembers(Request $request, SchoolMemberImportService $importService): RedirectResponse
    {
        $validated = $request->validate([
            'position_code' => ['required', Rule::in([Position::STUDENT, Position::TEACHER])],
            'file' => ['required', 'file', 'mimes:xlsx,xls', 'max:5120'],
        ]);

        /** @var Position $position */
        $position = Position::query()
            ->where('code', $validated['position_code'])
            ->firstOrFail();

        /** @var UploadedFile $file */
        $file = $request->file('file');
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
        return Inertia::render('admin/users/create-admin-jurusan');
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class)],
            'password' => ['required', 'confirmed', Password::defaults()],
            'role' => ['required', Rule::enum(UserRole::class), 'in:'.UserRole::AdminJurusan->value],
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
