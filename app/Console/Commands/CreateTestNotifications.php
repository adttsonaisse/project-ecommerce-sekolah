<?php

namespace App\Console\Commands;

use App\Models\Notification;
use App\Models\User;
use Illuminate\Console\Command;

class CreateTestNotifications extends Command
{
    protected $signature = 'notifications:create-test';

    protected $description = 'Create test notifications for admin and seller roles';

    public function handle(): int
    {
        if (app()->isProduction()) {
            $this->error('Refusing to run in production.');

            return self::FAILURE;
        }

        $admin = User::where('role', 'admin')->first();

        if (! $admin) {
            $this->error('No admin user found. Please create an admin user first.');

            return self::FAILURE;
        }

        // Admin notifications
        Notification::updateOrCreate(
            ['user_id' => $admin->id, 'key' => 'test-admin-product-1'],
            [
                'type' => 'product',
                'title' => 'Produk "Sepatu Olahraga" menunggu persetujuan',
                'description' => 'Seller baru mengajukan produk untuk ditinjau.',
                'href' => route('admin.products.moderation.index', absolute: false),
            ],
        );

        Notification::updateOrCreate(
            ['user_id' => $admin->id, 'key' => 'test-admin-order-1'],
            [
                'type' => 'order',
                'title' => 'Pesanan baru dari Budi Santoso',
                'description' => 'Total: Rp 500.000 - Menunggu verifikasi',
                'href' => route('admin.orders.index', absolute: false),
            ],
        );

        Notification::updateOrCreate(
            ['user_id' => $admin->id, 'key' => 'test-admin-system-1'],
            [
                'type' => 'system',
                'title' => 'Pengajuan Seller Toko Berkah',
                'description' => 'Permohonan menjadi seller baru menunggu peninjauan.',
                'href' => route('admin.seller-applications.index', absolute: false),
            ],
        );

        $this->info("✅ Created {$admin->name} test notifications!");

        // Show created count
        $count = Notification::where('user_id', $admin->id)->count();
        $this->info("   Total notifications for {$admin->name}: {$count}");

        return self::SUCCESS;
    }
}
