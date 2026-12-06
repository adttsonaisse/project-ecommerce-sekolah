<?php

namespace App\Services;

use App\Models\Position;
use App\Models\SchoolMember;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class StudentExpirationService
{
    public const string EXPIRED_MESSAGE = 'Akun siswa Anda sudah kedaluwarsa karena telah lulus. Silakan hubungi admin sekolah jika terjadi kesalahan.';

    /**
     * Indonesian academic year ends every June 30.
     * - Grade 12: June 30 of current academic year end
     * - Grade 11: +1 year
     * - Grade 10: +2 years
     */
    public static function defaultExpirationForGrade(int $gradeLevel, ?CarbonInterface $now = null): Carbon
    {
        $reference = $now !== null ? Carbon::instance($now) : Carbon::instance(now());
        $academicEndYear = $reference->month >= 7 ? $reference->year + 1 : $reference->year;
        $yearsRemaining = max(0, 12 - $gradeLevel);

        return Carbon::create($academicEndYear + $yearsRemaining, 6, 30, 23, 59, 59);
    }

    public function graduateMember(SchoolMember $member, ?CarbonInterface $at = null): void
    {
        $timestamp = $at !== null ? Carbon::instance($at) : Carbon::instance(now());

        DB::transaction(function () use ($member, $timestamp): void {
            $member->graduated_at = $timestamp;
            $member->expires_at = $timestamp;
            $member->save();

            if ($member->user_id !== null) {
                User::query()
                    ->whereKey($member->user_id)
                    ->update(['expires_at' => $timestamp]);

                $this->terminateUserSessions([$member->user_id]);
            }
        });
    }

    public function updateExpiration(SchoolMember $member, ?CarbonInterface $expiresAt): void
    {
        $expiresCarbon = $expiresAt !== null
            ? Carbon::instance($expiresAt)->endOfDay()
            : null;
        $now = Carbon::instance(now());
        $isNowExpired = $expiresCarbon !== null && $expiresCarbon->lessThanOrEqualTo($now);

        DB::transaction(function () use ($member, $expiresCarbon, $isNowExpired, $now): void {
            $member->expires_at = $expiresCarbon;
            $member->graduated_at = $isNowExpired
                ? ($member->graduated_at ?? $now)
                : null;
            $member->save();

            if ($member->user_id !== null) {
                User::query()
                    ->whereKey($member->user_id)
                    ->update(['expires_at' => $expiresCarbon]);

                if ($isNowExpired) {
                    $this->terminateUserSessions([$member->user_id]);
                }
            }
        });
    }

    public function graduateBulk(?int $classId = null, int $gradeLevel = 12, ?CarbonInterface $at = null): int
    {
        $now = $at !== null ? Carbon::instance($at) : Carbon::instance(now());
        $studentPositionId = Position::query()->where('code', Position::STUDENT)->value('id');

        if ($studentPositionId === null) {
            return 0;
        }

        return DB::transaction(function () use ($studentPositionId, $classId, $gradeLevel, $now): int {
            $query = SchoolMember::query()
                ->where('position_id', (int) $studentPositionId)
                ->whereNull('graduated_at')
                ->where(fn ($q) => $q
                    ->whereNull('expires_at')
                    ->orWhere('expires_at', '>', $now));

            if ($classId !== null) {
                $query->where('class_id', $classId);
            } else {
                $query->whereHas('schoolClass', fn ($q) => $q->where('grade_level', $gradeLevel));
            }

            $members = $query->get(['id', 'user_id']);

            if ($members->isEmpty()) {
                return 0;
            }

            $memberIds = $members->pluck('id')->map(fn ($id): int => (int) $id)->values()->all();
            $userIds = array_values($members->pluck('user_id')
                ->filter(fn ($id): bool => $id !== null)
                ->map(fn ($id): int => (int) $id)
                ->unique()
                ->all());

            SchoolMember::query()
                ->whereIn('id', $memberIds)
                ->update([
                    'graduated_at' => $now,
                    'expires_at' => $now,
                ]);

            if ($userIds !== []) {
                User::query()
                    ->whereIn('id', $userIds)
                    ->update(['expires_at' => $now]);

                $this->terminateUserSessions($userIds);
            }

            return count($memberIds);
        });
    }

    public function sweepExpiredStudents(): int
    {
        $now = Carbon::instance(now());
        $studentPositionId = Position::query()->where('code', Position::STUDENT)->value('id');

        if ($studentPositionId !== null) {
            SchoolMember::query()
                ->where('position_id', (int) $studentPositionId)
                ->whereNull('graduated_at')
                ->whereNotNull('expires_at')
                ->where('expires_at', '<=', $now)
                ->update([
                    'graduated_at' => DB::raw('expires_at'),
                ]);
        }

        $expiredUserIds = array_values(User::query()
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', $now)
            ->pluck('id')
            ->map(fn ($id): int => (int) $id)
            ->all());

        if ($expiredUserIds === []) {
            return 0;
        }

        $this->terminateUserSessions($expiredUserIds);

        return count($expiredUserIds);
    }

    /**
     * @param  list<int>  $userIds
     */
    public function terminateUserSessions(array $userIds): void
    {
        if ($userIds === []) {
            return;
        }

        User::query()
            ->whereIn('id', $userIds)
            ->update(['remember_token' => null]);

        if (Schema::hasTable('sessions')) {
            DB::table('sessions')
                ->whereIn('user_id', $userIds)
                ->delete();
        }
    }
}
