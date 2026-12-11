<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\MajorGroup;
use App\Models\SchoolClass;
use App\Models\User;
use App\Support\StudentActivity;
use App\Support\TableDownload;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Students' buying and selling. Admins see the whole school; an admin jurusan
 * only ever sees their own department.
 *
 * @phpstan-import-type Student from StudentActivity
 */
class StudentActivityController extends Controller
{
    private const int STUDENTS_PER_PAGE = 20;

    private const int TRANSACTIONS_PER_PAGE = 10;

    public function index(Request $request): Response
    {
        $filters = $this->filters($request);
        $isAdmin = $this->isAdmin($request);
        // The department being looked at: an admin jurusan's own, or an admin's pick.
        $department = $this->department($request, $filters['department']);

        if (! $isAdmin && $department === null) {
            return Inertia::render('student-activity/index', [
                'scope' => ['is_admin' => false, 'department' => null],
                'filters' => $filters,
                'report' => null,
            ]);
        }

        $activity = new StudentActivity($isAdmin ? null : $department, $filters['period']);
        $everyone = $activity->students();
        $all = $this->inDepartment($everyone, $department);
        $rows = $this->narrow($all, $filters);
        $classes = (new StudentActivity($department, $filters['period']))->classes();

        return Inertia::render('student-activity/index', [
            'scope' => [
                'is_admin' => $isAdmin,
                'department' => $department === null ? null : [
                    'code' => $department->shortName(),
                    'name' => $department->fullName(),
                ],
            ],
            'filters' => $filters,
            'report' => [
                'summary' => [
                    ...$this->totals($all),
                    'spent' => array_sum(array_column($all, 'spent')),
                    'sold' => array_sum(array_column($all, 'sold')),
                ],
                'groups' => $isAdmin ? $this->departments($everyone) : $this->classes($all, $classes),
                'departments' => $isAdmin ? MajorGroup::options() : [],
                'classes' => array_values($classes->map(fn (SchoolClass $class): array => ['id' => $class->id, 'name' => $class->name])->all()),
                'students' => $this->paginate($request, $rows, self::STUDENTS_PER_PAGE),
            ],
        ]);
    }

    public function show(Request $request, User $user): Response
    {
        $period = $this->filters($request)['period'];
        $kind = $this->kind($request);
        [$activity, $student] = $this->scopedStudent($request, $user, $period);

        $transactions = $activity->transactions($user->id);
        $page = $this->paginate(
            $request,
            $kind === 'all' ? $transactions : array_values(array_filter($transactions, fn (array $row): bool => $row['kind'] === $kind)),
            self::TRANSACTIONS_PER_PAGE,
        );
        $department = MajorGroup::query()->find($student['department_id']);

        return Inertia::render('student-activity/show', [
            'isAdmin' => $this->isAdmin($request),
            'student' => [
                ...$student,
                'department_name' => $department?->fullName(),
            ],
            'period' => $period,
            'kind' => $kind,
            'timeline' => $activity->timeline($transactions),
            'channels' => (object) array_count_values(array_map(fn (array $row): string => "{$row['kind']}-{$row['channel']}", $transactions)),
            'transactions' => [...$page->toArray(), 'data' => $activity->withItems(array_values($page->items()), $user->id)],
        ]);
    }

    public function export(Request $request): StreamedResponse
    {
        $filters = $this->filters($request);
        $department = $this->department($request, $filters['department']);
        $rows = $this->scopedActivity($request, $filters['period'])->students();
        $rows = $this->narrow($this->inDepartment($rows, $department), $filters);

        return TableDownload::make(
            'aktivitas-siswa',
            $this->format($request),
            ['Nama', 'NIS', 'Kelas', 'Jurusan', 'Jumlah beli', 'Jumlah jual', 'Total transaksi', 'Nilai belanja', 'Nilai penjualan', 'Ulasan', 'Transaksi terakhir'],
            array_map(fn (array $row): array => [
                $row['name'],
                $row['identity_number'],
                $row['class'],
                $row['department'],
                $row['buys'],
                $row['sells'],
                $row['total'],
                $row['spent'],
                $row['sold'],
                $row['reviews'],
                $this->localTime($row['last_at']),
            ], $rows),
        );
    }

    public function exportStudent(Request $request, User $user): StreamedResponse
    {
        [$activity, $student] = $this->scopedStudent($request, $user, $this->filters($request)['period']);

        return TableDownload::make(
            'transaksi-'.Str::slug($student['name']),
            $this->format($request),
            ['Waktu', 'Jenis', 'Kode', 'Lewat', 'Jumlah barang', 'Nilai'],
            array_map(fn (array $row): array => [
                $this->localTime($row['at']),
                $row['kind'] === 'buy' ? 'Beli' : 'Jual',
                $row['code'],
                match ($row['channel']) {
                    'online' => 'Pesanan online',
                    'pos' => 'Kasir UP Jurusan',
                    default => 'Titipan di toko lain',
                },
                $row['quantity'],
                $row['amount'],
            ], $activity->transactions($user->id)),
        );
    }

    /**
     * @return array{period: string, department: int|null, class_id: int|null, activity: string, sort: string, q: string}
     */
    private function filters(Request $request): array
    {
        $validated = $request->validate([
            'period' => ['nullable', Rule::in(StudentActivity::PERIODS)],
            'department' => ['nullable', 'integer', 'exists:major_groups,id'],
            'class_id' => ['nullable', 'integer'],
            'activity' => ['nullable', 'in:all,active,inactive'],
            'sort' => ['nullable', 'in:total,buys,sells,recent,name'],
            'q' => ['nullable', 'string', 'max:255'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        return [
            'period' => $validated['period'] ?? 'semester',
            'department' => isset($validated['department']) && $this->isAdmin($request) ? (int) $validated['department'] : null,
            'class_id' => isset($validated['class_id']) ? (int) $validated['class_id'] : null,
            'activity' => $validated['activity'] ?? 'all',
            'sort' => $validated['sort'] ?? 'total',
            'q' => trim($validated['q'] ?? ''),
        ];
    }

    private function isAdmin(Request $request): bool
    {
        return $request->user()?->role === UserRole::Admin;
    }

    /**
     * Only admins may choose a department; anyone else is held to their own.
     */
    private function department(Request $request, ?int $chosen): ?MajorGroup
    {
        $id = $this->isAdmin($request) ? $chosen : $request->user()?->major_group_id;

        return $id === null ? null : MajorGroup::query()->find($id);
    }

    private function scopedActivity(Request $request, string $period): StudentActivity
    {
        $department = $this->department($request, null);
        // Without this, a missing department would mean the whole school.
        abort_if(! $this->isAdmin($request) && $department === null, 403);

        return new StudentActivity($department, $period);
    }

    /**
     * @return array{StudentActivity, Student}
     */
    private function scopedStudent(Request $request, User $user, string $period): array
    {
        $activity = $this->scopedActivity($request, $period);
        $student = $activity->student($user->id);
        abort_if($student === null, 404);

        return [$activity, $student];
    }

    private function kind(Request $request): string
    {
        return $request->validate(['kind' => ['nullable', 'in:all,buy,sell']])['kind'] ?? 'all';
    }

    private function format(Request $request): string
    {
        return $request->validate(['format' => ['nullable', 'in:xlsx,csv']])['format'] ?? 'xlsx';
    }

    private function localTime(?string $at): ?string
    {
        return $at === null ? null : CarbonImmutable::parse($at)->setTimezone(TableDownload::TIMEZONE)->format('Y-m-d H:i');
    }

    /**
     * @template T of array<string, mixed>
     *
     * @param  list<T>  $rows
     * @return LengthAwarePaginator<int, T>
     */
    private function paginate(Request $request, array $rows, int $perPage): LengthAwarePaginator
    {
        $page = LengthAwarePaginator::resolveCurrentPage();

        return (new LengthAwarePaginator(
            array_slice($rows, ($page - 1) * $perPage, $perPage),
            count($rows),
            $perPage,
            $page,
            ['path' => $request->url()],
        ))->withQueryString()->onEachSide(1);
    }

    /**
     * @param  list<Student>  $students
     * @return list<Student>
     */
    private function inDepartment(array $students, ?MajorGroup $department): array
    {
        return $department === null
            ? $students
            : array_values(array_filter($students, fn (array $row): bool => $row['department_id'] === $department->id));
    }

    /**
     * @param  list<Student>  $students
     * @param  array{class_id: int|null, activity: string, sort: string, q: string}  $filters
     * @return list<Student>
     */
    private function narrow(array $students, array $filters): array
    {
        $needle = mb_strtolower($filters['q']);
        $key = $filters['sort'] === 'recent' ? 'last_at' : $filters['sort'];
        $matches = array_filter($students, fn (array $row): bool => ($filters['class_id'] === null || $row['class_id'] === $filters['class_id'])
            && ($filters['activity'] === 'all' || ($row['total'] > 0) === ($filters['activity'] === 'active'))
            && ($needle === '' || str_contains(mb_strtolower($row['name'].' '.$row['identity_number']), $needle)));

        usort($matches, function (array $a, array $b) use ($key): int {
            $byName = strnatcasecmp($a['name'], $b['name']);

            return $key === 'name' ? $byName : (($b[$key] ?? null) <=> ($a[$key] ?? null) ?: $byName);
        });

        return $matches;
    }

    /**
     * Every department, busiest first.
     *
     * @param  list<Student>  $students
     * @return list<array{id: int|null, code: string, name: string, students: int, active: int, buys: int, sells: int}>
     */
    private function departments(array $students): array
    {
        $groups = array_values(MajorGroup::query()->get()
            ->sortBy(fn (MajorGroup $group): string => $group->shortName())
            ->map(fn (MajorGroup $group): array => [
                'id' => $group->id,
                'code' => $group->shortName(),
                'name' => $group->fullName(),
                ...$this->totals($this->inDepartment($students, $group)),
            ])
            ->sortByDesc(fn (array $group): int => $group['buys'] + $group['sells'])
            ->all());
        $unplaced = array_values(array_filter($students, fn (array $row): bool => $row['department_id'] === null));

        return $unplaced === []
            ? $groups
            : [...$groups, ['id' => null, 'code' => '–', 'name' => 'Belum punya kelas', ...$this->totals($unplaced)]];
    }

    /**
     * @param  list<Student>  $students
     * @param  Collection<int, SchoolClass>  $classes
     * @return list<array{id: int, grade: int, name: string, students: int, active: int, buys: int, sells: int}>
     */
    private function classes(array $students, Collection $classes): array
    {
        return array_values($classes
            ->sort(fn (SchoolClass $a, SchoolClass $b): int => $a->grade_level <=> $b->grade_level ?: strnatcmp($a->name, $b->name))
            ->map(fn (SchoolClass $class): array => [
                'id' => $class->id,
                'grade' => $class->grade_level,
                'name' => $class->name,
                ...$this->totals(array_values(array_filter($students, fn (array $row): bool => $row['class_id'] === $class->id))),
            ])
            ->all());
    }

    /**
     * @param  list<Student>  $students
     * @return array{students: int, active: int, buys: int, sells: int}
     */
    private function totals(array $students): array
    {
        return [
            'students' => count($students),
            'active' => count(array_filter($students, fn (array $row): bool => $row['total'] > 0)),
            'buys' => array_sum(array_column($students, 'buys')),
            'sells' => array_sum(array_column($students, 'sells')),
        ];
    }
}
