<?php

namespace App\Http\Controllers;

use App\Models\Position;
use App\Models\SchoolMember;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RegistrationLookupController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'position_id' => ['required', 'integer', Rule::exists('positions', 'id')],
            'identity_number' => ['required', 'string', 'max:64'],
        ]);

        /** @var Position $position */
        $position = Position::query()->findOrFail((int) $validated['position_id']);
        $isStudent = $position->code === Position::STUDENT;
        $identityLabel = $isStudent ? 'NIS' : 'NIP';
        $normalized = SchoolMember::normalizeIdentityNumber((string) $validated['identity_number']);

        /** @var SchoolMember|null $member */
        $member = SchoolMember::query()
            ->with(['position', 'schoolClass.major'])
            ->where('position_id', $position->id)
            ->where('identity_number', $normalized)
            ->first();

        if ($member === null) {
            return response()->json([
                'status' => 'not_found',
                'message' => "{$identityLabel} tidak terdaftar di data sekolah. Silakan hubungi admin.",
            ], 404);
        }

        if ($member->isActivated()) {
            return response()->json([
                'status' => 'already_registered',
                'message' => "{$identityLabel} ini sudah terdaftar. Silakan masuk menggunakan akun Anda.",
            ], 409);
        }

        if ($member->isExpired()) {
            return response()->json([
                'status' => 'expired',
                'message' => 'Data siswa ini sudah lulus / masa berlaku akun telah berakhir sehingga tidak dapat didaftarkan.',
            ], 422);
        }

        if ($isStudent && $member->schoolClass === null) {
            return response()->json([
                'status' => 'incomplete',
                'message' => 'Data kelas siswa belum lengkap. Silakan hubungi admin.',
            ], 422);
        }

        $schoolClass = $member->schoolClass;

        return response()->json([
            'status' => 'available',
            'member' => [
                'identity_number' => $member->identity_number,
                'name' => $member->name,
                'position' => [
                    'id' => $position->id,
                    'code' => $position->code,
                    'name' => $position->name,
                ],
                'school_class' => $isStudent && $schoolClass !== null ? [
                    'id' => $schoolClass->id,
                    'name' => $schoolClass->name,
                    'grade_level' => $schoolClass->grade_level,
                    'major_code' => $schoolClass->major->code,
                    'major_name' => $schoolClass->major->name,
                ] : null,
            ],
        ]);
    }
}
