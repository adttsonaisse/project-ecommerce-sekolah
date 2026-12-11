<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\MajorGroup;
use App\Models\Position;
use App\Models\SchoolClass;
use App\Models\SchoolMember;
use App\Models\UpJurusan;
use App\Models\User;
use Illuminate\Database\Seeder;

class TestingUserSeeder extends Seeder
{
    /**
     * Seed test accounts for local development.
     */
    public function run(): void
    {
        if (! Position::query()->where('code', Position::TEACHER)->exists()) {
            $this->call(SchoolReferenceSeeder::class);
        }

        $teacherPosition = Position::query()
            ->where('code', Position::TEACHER)
            ->firstOrFail();
        $studentPosition = Position::query()
            ->where('code', Position::STUDENT)
            ->firstOrFail();
        $studentClassId = SchoolClass::query()->value('id');

        foreach ($this->users() as $user) {
            User::query()->updateOrCreate(
                ['email' => $user['email']],
                [
                    'name' => $user['name'],
                    'role' => $user['role'],
                    'password' => 'password',
                    'position_id' => $user['role'] === UserRole::Buyer ? $studentPosition->id : $teacherPosition->id,
                    'class_id' => $user['role'] === UserRole::Buyer ? $studentClassId : null,
                    'up_jurusan_id' => null,
                ],
            );
        }

        $adminJurusan = User::query()
            ->where('email', 'admin.jurusan@educart.test')
            ->firstOrFail();
        $adminJurusan->major_group_id = MajorGroup::query()->where('code', 'software-engineering')->value('id');
        $adminJurusan->save();
        $picket = User::query()
            ->where('email', 'picket@educart.test')
            ->firstOrFail();
        $upJurusan = UpJurusan::query()->updateOrCreate(
            ['name' => 'UP RPL'],
            [
                'admin_jurusan_id' => $adminJurusan->id,
                'description' => 'Unit produksi jurusan RPL untuk demo EduCart.',
            ],
        );

        $picket->update(['up_jurusan_id' => $upJurusan->id]);

        $buyer = User::query()
            ->where('email', 'buyer@educart.test')
            ->firstOrFail();
        $seller = User::query()
            ->where('email', 'seller@educart.test')
            ->firstOrFail();

        $buyerMember = SchoolMember::query()->updateOrCreate(
            [
                'position_id' => $studentPosition->id,
                'identity_number' => '10240001',
            ],
            [
                'name' => $buyer->name,
                'class_id' => $studentClassId,
            ],
        );
        $buyerMember->user_id = $buyer->id;
        $buyerMember->save();

        $sellerMember = SchoolMember::query()->updateOrCreate(
            [
                'position_id' => $teacherPosition->id,
                'identity_number' => '198501012010011001',
            ],
            [
                'name' => $seller->name,
                'class_id' => null,
            ],
        );
        $sellerMember->user_id = $seller->id;
        $sellerMember->save();

        SchoolMember::query()->updateOrCreate(
            [
                'position_id' => $studentPosition->id,
                'identity_number' => '10240002',
            ],
            [
                'name' => 'Budi Santoso',
                'class_id' => $studentClassId,
            ],
        );

        SchoolMember::query()->updateOrCreate(
            [
                'position_id' => $studentPosition->id,
                'identity_number' => '10240003',
            ],
            [
                'name' => 'Siti Aminah',
                'class_id' => $studentClassId,
            ],
        );

        SchoolMember::query()->updateOrCreate(
            [
                'position_id' => $teacherPosition->id,
                'identity_number' => '198702022011012001',
            ],
            [
                'name' => 'Ahmad Fauzi, S.Pd.',
                'class_id' => null,
            ],
        );
    }

    /**
     * @return array<int, array{name: string, email: string, role: UserRole}>
     */
    private function users(): array
    {
        return [
            [
                'name' => 'Admin EduCart',
                'email' => 'admin@educart.test',
                'role' => UserRole::Admin,
            ],
            [
                'name' => 'Seller EduCart',
                'email' => 'seller@educart.test',
                'role' => UserRole::Seller,
            ],
            [
                'name' => 'Buyer EduCart',
                'email' => 'buyer@educart.test',
                'role' => UserRole::Buyer,
            ],
            [
                'name' => 'Admin Jurusan EduCart',
                'email' => 'admin.jurusan@educart.test',
                'role' => UserRole::AdminJurusan,
            ],
            [
                'name' => 'Picket Officer EduCart',
                'email' => 'picket@educart.test',
                'role' => UserRole::PicketOfficer,
            ],
        ];
    }
}
