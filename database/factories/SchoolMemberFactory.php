<?php

namespace Database\Factories;

use App\Models\Major;
use App\Models\MajorGroup;
use App\Models\Position;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SchoolMember>
 */
class SchoolMemberFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $studentPosition = Position::query()->firstOrCreate(
            ['code' => Position::STUDENT],
            ['name' => 'Siswa'],
        );

        $schoolClass = $this->resolveDefaultClass();

        return [
            'position_id' => $studentPosition->id,
            'identity_number' => fake()->unique()->numerify('1024####'),
            'name' => fake()->name(),
            'class_id' => $schoolClass->id,
            'user_id' => null,
        ];
    }

    public function student(?SchoolClass $schoolClass = null): static
    {
        return $this->state(function () use ($schoolClass): array {
            $studentPosition = Position::query()->firstOrCreate(
                ['code' => Position::STUDENT],
                ['name' => 'Siswa'],
            );

            $resolvedClass = $schoolClass ?? $this->resolveDefaultClass();

            return [
                'position_id' => $studentPosition->id,
                'identity_number' => fake()->unique()->numerify('1024####'),
                'class_id' => $resolvedClass->id,
            ];
        });
    }

    public function teacher(): static
    {
        return $this->state(function (): array {
            $teacherPosition = Position::query()->firstOrCreate(
                ['code' => Position::TEACHER],
                ['name' => 'Guru'],
            );

            return [
                'position_id' => $teacherPosition->id,
                'identity_number' => fake()->unique()->numerify('198###############'),
                'class_id' => null,
            ];
        });
    }

    public function claimedBy(User $user): static
    {
        return $this->state(fn (): array => [
            'user_id' => $user->id,
        ]);
    }

    public function graduated(): static
    {
        $now = now()->subDay();

        return $this->state(fn (): array => [
            'expires_at' => $now,
            'graduated_at' => $now,
        ]);
    }

    private function resolveDefaultClass(): SchoolClass
    {
        $existing = SchoolClass::query()->first();

        if ($existing !== null) {
            return $existing;
        }

        $majorGroup = MajorGroup::query()->firstOrCreate(
            ['code' => 'software-engineering'],
            ['name' => 'Rekayasa Perangkat Lunak'],
        );

        $major = Major::query()->firstOrCreate(
            [
                'code' => 'RPL',
                'grade_min' => 11,
                'grade_max' => 12,
            ],
            [
                'major_group_id' => $majorGroup->id,
                'name' => 'Rekayasa Perangkat Lunak',
            ],
        );

        return SchoolClass::query()->firstOrCreate(
            [
                'major_id' => $major->id,
                'grade_level' => 11,
                'section' => 1,
            ],
            [
                'name' => 'XI RPL 1',
            ],
        );
    }
}
