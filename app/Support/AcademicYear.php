<?php

namespace App\Support;

use App\Enums\UserRole;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Position;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\Setting;
use App\Models\User;
use App\Services\StudentExpirationService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Moving the school to its next year: students go up one grade and the last
 * grade graduates, which closes the stores graduates own.
 *
 * @phpstan-type Move array{class_id: int, class: string, students: int, target: int|null, options: list<array{id: int, name: string}>}
 * @phpstan-type Plan array{from: string, to: string, promoted: int, graduates: int, stores: int, busy: int, moves: list<Move>, blocked: string|null}
 */
class AcademicYear
{
    public const string KEY = 'academic_year';

    public const int LAST_GRADE = 12;

    /** A second reset this soon is a mistake, not a new school year. */
    private const int MONTHS_BETWEEN_RESETS = 6;

    /**
     * @return Plan
     */
    public static function plan(): array
    {
        $start = self::start();
        $classes = SchoolClass::query()->with('major')->orderBy('grade_level')->orderBy('name')->get();
        $students = self::studentsPerClass();
        $graduates = self::graduatingUserIds();
        $busy = self::busyCount($graduates);
        $moves = [];
        $graduating = 0;

        foreach ($classes as $class) {
            $count = $students[$class->id] ?? 0;

            if ($class->grade_level >= self::LAST_GRADE) {
                $graduating += $count;
            } elseif ($count > 0) {
                $moves[] = [
                    'class_id' => $class->id,
                    'class' => $class->name,
                    'students' => $count,
                    ...self::destination($class, $classes),
                ];
            }
        }

        return [
            'from' => self::name($start),
            'to' => self::name($start + 1),
            'promoted' => array_sum(array_column($moves, 'students')),
            'graduates' => $graduating,
            'stores' => User::query()->whereKey($graduates)->where('role', UserRole::Seller)->count(),
            'busy' => $busy,
            'moves' => $moves,
            'blocked' => match (true) {
                self::resetRecently() => 'Tahun ajaran baru saja direset. Reset berikutnya bisa dijalankan '.self::MONTHS_BETWEEN_RESETS.' bulan setelah yang terakhir.',
                $busy > 0 => "{$busy} siswa kelas XII masih punya pesanan berjalan. Selesaikan atau batalkan dulu.",
                $moves === [] && $graduating === 0 => 'Belum ada siswa aktif yang bisa dinaikkan kelasnya.',
                default => null,
            },
        ];
    }

    /**
     * @param  array<int|string, mixed>  $choices  class id => class id to move to, or null to stay
     * @return array{from: string, to: string, promoted: int, graduates: int}
     */
    public static function reset(array $choices): array
    {
        return DB::transaction(function () use ($choices): array {
            // Two admins pressing the button together must not move everyone twice.
            Setting::query()->insertOrIgnore([
                'key' => self::KEY,
                'value' => json_encode(['start' => self::start(), 'reset_at' => null]),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            Setting::query()->where('key', self::KEY)->lockForUpdate()->first();

            $plan = self::plan();

            if ($plan['blocked'] !== null) {
                throw ValidationException::withMessages(['confirm' => $plan['blocked']]);
            }

            $targets = self::targets($plan['moves'], $choices);
            $start = self::start();
            $now = Carbon::instance(now());
            $expiration = app(StudentExpirationService::class);
            $withoutRoster = array_values(self::studentUsers()
                ->whereHas('schoolClass', fn (Builder $query) => $query->where('grade_level', self::LAST_GRADE))
                ->pluck('id')->map(fn (mixed $id): int => (int) $id)->all());

            $expiration->graduateBulk(null, self::LAST_GRADE, $now);
            User::query()->whereKey($withoutRoster)->update(['expires_at' => $now]);
            $expiration->terminateUserSessions($withoutRoster);

            $promoted = 0;

            // Highest grade first, so nobody moves up twice.
            foreach (array_reverse($plan['moves']) as $move) {
                $target = $targets[$move['class_id']];

                if ($target === null) {
                    continue;
                }

                $promoted += $move['students'];
                $members = self::students()->where('class_id', $move['class_id']);
                $userIds = (clone $members)->whereNotNull('user_id')->pluck('user_id');
                $members->update(['class_id' => $target]);
                User::query()->whereKey($userIds)->update(['class_id' => $target]);
                self::studentUsers()->where('class_id', $move['class_id'])->update(['class_id' => $target]);
            }

            Setting::query()->where('key', self::KEY)->update([
                'value' => json_encode(['start' => $start + 1, 'reset_at' => $now->toIso8601String()]),
            ]);

            return ['from' => $plan['from'], 'to' => $plan['to'], 'promoted' => $promoted, 'graduates' => $plan['graduates']];
        });
    }

    /**
     * Every student as they are now, to put things back by hand if needed.
     *
     * @return list<list<string|null>>
     */
    public static function backup(): array
    {
        return array_values(SchoolMember::query()
            ->where('position_id', self::studentPositionId())
            ->with(['schoolClass', 'user'])
            ->orderBy('class_id')->orderBy('name')
            ->get()
            ->map(fn (SchoolMember $member): array => [
                $member->identity_number,
                $member->name,
                $member->schoolClass?->name,
                $member->user?->email,
                $member->user?->role->value,
                $member->expires_at?->toDateString(),
                $member->graduated_at?->toDateString(),
            ])->all());
    }

    /**
     * @param  list<Move>  $moves
     * @param  array<int|string, mixed>  $choices
     * @return array<int, int|null>
     */
    private static function targets(array $moves, array $choices): array
    {
        $targets = [];

        foreach ($moves as $move) {
            $id = $move['class_id'];

            if (! array_key_exists($id, $choices)) {
                if ($move['target'] === null && $move['options'] !== []) {
                    throw ValidationException::withMessages(['confirm' => "Pilih kelas tujuan untuk {$move['class']}."]);
                }

                $targets[$id] = $move['target'];

                continue;
            }

            $choice = filled($choices[$id]) ? (int) $choices[$id] : null;

            if ($choice !== null && ! in_array($choice, array_column($move['options'], 'id'), true)) {
                throw ValidationException::withMessages(['confirm' => "Kelas tujuan untuk {$move['class']} tidak cocok."]);
            }

            $targets[$id] = $choice;
        }

        return $targets;
    }

    /**
     * Where a class goes next year. Grade X is taught per major group, so it
     * can lead to more than one major; the admin picks in that case.
     *
     * @param  Collection<int, SchoolClass>  $classes
     * @return array{target: int|null, options: list<array{id: int, name: string}>}
     */
    private static function destination(SchoolClass $class, Collection $classes): array
    {
        $grade = $class->grade_level + 1;
        $next = $classes->where('grade_level', $grade)->values();
        $options = $class->major->grade_max >= $grade
            ? $next->where('major_id', $class->major_id)
            : $next->filter(fn (SchoolClass $option): bool => $option->major->major_group_id === $class->major->major_group_id);
        $sameSection = $options->where('section', $class->section);
        $target = match (1) {
            $options->count() => $options->first(),
            $sameSection->count() => $sameSection->first(),
            default => null,
        };

        return [
            'target' => $target?->id,
            'options' => array_values($options->map(fn (SchoolClass $option): array => [
                'id' => $option->id, 'name' => $option->name,
            ])->all()),
        ];
    }

    /**
     * @return array<int, int> class id => active students
     */
    private static function studentsPerClass(): array
    {
        $counts = [];

        foreach ([self::students(), self::studentUsers()] as $query) {
            foreach ($query->whereNotNull('class_id')->toBase()->selectRaw('class_id, count(*) as total')->groupBy('class_id')->get() as $row) {
                $counts[(int) $row->class_id] = ($counts[(int) $row->class_id] ?? 0) + (int) $row->total;
            }
        }

        return $counts;
    }

    /**
     * @return list<int>
     */
    private static function graduatingUserIds(): array
    {
        $lastGrade = fn (Builder $query) => $query->where('grade_level', self::LAST_GRADE);

        return array_values(self::students()->whereHas('schoolClass', $lastGrade)->whereNotNull('user_id')->pluck('user_id')
            ->merge(self::studentUsers()->whereHas('schoolClass', $lastGrade)->pluck('id'))
            ->map(fn (mixed $id): int => (int) $id)
            ->all());
    }

    /**
     * Graduates who are still in the middle of buying or selling something.
     *
     * @param  list<int>  $userIds
     */
    private static function busyCount(array $userIds): int
    {
        return Order::query()
            ->whereIn('user_id', $userIds)
            ->whereIn('status', ActorLifecycle::activeOrderStatuses())
            ->pluck('user_id')
            ->merge(OrderItem::query()
                ->whereIn('order_items.status', ActorLifecycle::activeOrderItemStatuses())
                ->join('products', 'products.id', '=', 'order_items.product_id')
                ->whereIn('products.seller_id', $userIds)
                ->pluck('products.seller_id'))
            ->unique()
            ->count();
    }

    /**
     * Students on the school's roster who have not graduated.
     *
     * @return Builder<SchoolMember>
     */
    private static function students(): Builder
    {
        return SchoolMember::query()
            ->where('position_id', self::studentPositionId())
            ->whereNull('graduated_at')
            ->where(fn (Builder $query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()));
    }

    /**
     * Student accounts made before the roster existed.
     *
     * @return Builder<User>
     */
    private static function studentUsers(): Builder
    {
        return User::query()
            ->where('position_id', self::studentPositionId())
            ->where(fn (Builder $query) => $query->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->whereNotIn('id', SchoolMember::query()->whereNotNull('user_id')->select('user_id'));
    }

    private static function studentPositionId(): int
    {
        return (int) Position::query()->where('code', Position::STUDENT)->value('id');
    }

    private static function name(int $start): string
    {
        return $start.'/'.($start + 1);
    }

    /** First calendar year of the current school year. */
    private static function start(): int
    {
        $today = now(OpeningHours::TIMEZONE);

        // Before the first reset: July is when schools run it, so it still counts as the old year.
        return (int) (self::state()['start'] ?? ($today->month >= 8 ? $today->year : $today->year - 1));
    }

    private static function resetRecently(): bool
    {
        $resetAt = self::state()['reset_at'] ?? null;

        return $resetAt !== null && Carbon::parse($resetAt)->addMonths(self::MONTHS_BETWEEN_RESETS)->isFuture();
    }

    /**
     * @return array{start?: int, reset_at?: string|null}
     */
    private static function state(): array
    {
        $raw = Setting::query()->where('key', self::KEY)->value('value');
        $state = is_string($raw) ? json_decode($raw, true) : null;

        return is_array($state) ? $state : [];
    }
}
