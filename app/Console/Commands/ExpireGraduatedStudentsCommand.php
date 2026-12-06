<?php

namespace App\Console\Commands;

use App\Services\StudentExpirationService;
use Illuminate\Console\Command;

class ExpireGraduatedStudentsCommand extends Command
{
    protected $signature = 'students:expire-graduated';

    protected $description = 'Tandai siswa yang telah melewati tanggal lulus/expired dan hapus sesi aktif mereka.';

    public function handle(StudentExpirationService $expirationService): int
    {
        $count = $expirationService->sweepExpiredStudents();

        $this->info("Berhasil memproses {$count} akun siswa yang telah kedaluwarsa.");

        return self::SUCCESS;
    }
}
