<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Enums\UserRole;
use App\Models\Position;
use App\Models\SchoolMember;
use App\Models\User;
use App\Services\StudentExpirationService;
use App\Support\SystemActor;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        $throttleKey = 'register|'.(string) request()->ip();

        if (RateLimiter::tooManyAttempts($throttleKey, 3)) {
            throw ValidationException::withMessages([
                'email' => __('Terlalu banyak percobaan pendaftaran. Silakan coba lagi dalam satu menit.'),
            ]);
        }

        // Successful signups keep counting toward the ip limit: the goal is
        // capping account-creation volume per ip, not just failed attempts.
        RateLimiter::hit($throttleKey);

        $validator = Validator::make($input, [
            'position_id' => ['required', 'integer', Rule::exists('positions', 'id')],
            'identity_number' => ['required', 'string', 'max:64'],
            'email' => $this->emailRules(),
            // Phone stays nullable on profile updates, but registration requires it.
            'phone' => ['required', 'string', 'max:32', 'regex:/^(\+?62|0)[0-9]{8,14}$/'],
            'password' => $this->passwordRules(),
        ]);

        $validator->after(function ($validator) use ($input): void {
            if (strtolower(trim((string) ($input['email'] ?? ''))) === SystemActor::email()) {
                $validator->errors()->add('email', __('Email ini tidak tersedia untuk pendaftaran.'));
            }

            $positionId = (int) ($input['position_id'] ?? 0);
            $identityRaw = (string) ($input['identity_number'] ?? '');
            $normalizedIdentity = SchoolMember::normalizeIdentityNumber($identityRaw);

            if ($positionId <= 0 || $normalizedIdentity === '') {
                return;
            }

            /** @var Position|null $position */
            $position = Position::query()->find($positionId);
            if ($position === null) {
                return;
            }

            $isStudent = $position->code === Position::STUDENT;
            $identityLabel = $isStudent ? 'NIS' : 'NIP';

            /** @var SchoolMember|null $member */
            $member = SchoolMember::query()
                ->where('position_id', $position->id)
                ->where('identity_number', $normalizedIdentity)
                ->first();

            if ($member === null) {
                $validator->errors()->add('identity_number', "{$identityLabel} tidak terdaftar di data sekolah. Silakan hubungi admin.");

                return;
            }

            if ($member->isActivated()) {
                $validator->errors()->add('identity_number', "{$identityLabel} ini sudah terdaftar. Silakan masuk menggunakan akun Anda.");

                return;
            }

            if ($member->isExpired()) {
                $validator->errors()->add('identity_number', 'Data siswa ini sudah lulus / masa berlaku akun telah berakhir sehingga tidak dapat didaftarkan.');

                return;
            }

            if ($isStudent && $member->class_id === null) {
                $validator->errors()->add('identity_number', 'Data kelas siswa belum lengkap. Silakan hubungi admin.');
            }
        });

        $validator->validate();

        $positionId = (int) $input['position_id'];
        $normalizedIdentity = SchoolMember::normalizeIdentityNumber((string) $input['identity_number']);

        /** @var Position $position */
        $position = Position::query()->findOrFail($positionId);
        $isStudent = $position->code === Position::STUDENT;
        $identityLabel = $isStudent ? 'NIS' : 'NIP';

        return DB::transaction(function () use ($position, $normalizedIdentity, $isStudent, $identityLabel, $input): User {
            /** @var SchoolMember|null $member */
            $member = SchoolMember::query()
                ->where('position_id', $position->id)
                ->where('identity_number', $normalizedIdentity)
                ->lockForUpdate()
                ->first();

            if ($member === null) {
                throw ValidationException::withMessages([
                    'identity_number' => "{$identityLabel} tidak terdaftar di data sekolah. Silakan hubungi admin.",
                ]);
            }

            if ($member->isActivated()) {
                throw ValidationException::withMessages([
                    'identity_number' => "{$identityLabel} ini sudah terdaftar. Silakan masuk menggunakan akun Anda.",
                ]);
            }

            if ($member->isExpired()) {
                throw ValidationException::withMessages([
                    'identity_number' => 'Data siswa ini sudah lulus / masa berlaku akun telah berakhir sehingga tidak dapat didaftarkan.',
                ]);
            }

            if ($isStudent && $member->class_id === null) {
                throw ValidationException::withMessages([
                    'identity_number' => 'Data kelas siswa belum lengkap. Silakan hubungi admin.',
                ]);
            }

            $resolvedStudentExpiry = $isStudent
                ? ($member->expires_at ?? StudentExpirationService::defaultExpiration())
                : null;

            // Name, position_id, class_id, and expires_at are locked from school_members.
            // Role is not mass-assignable; registration always hardcodes Buyer.
            $user = new User([
                'name' => $member->name,
                'email' => $input['email'],
                'phone' => $input['phone'],
                'password' => $input['password'],
            ]);
            $user->role = UserRole::Buyer;
            $user->position_id = $member->position_id;
            $user->class_id = $isStudent ? $member->class_id : null;
            $user->expires_at = $resolvedStudentExpiry;
            $user->save();

            $member->user_id = $user->id;
            if ($isStudent && $member->expires_at === null) {
                $member->expires_at = $resolvedStudentExpiry;
            }
            $member->save();

            return $user;
        });
    }
}
