<?php

namespace App\Support;

use App\Models\Setting;
use App\Models\User;

/**
 * The popup that asks for feedback after someone finishes something.
 */
class FeedbackPrompts
{
    public const string SETTING = 'feedback_prompts';

    private const int HOURS_BETWEEN = 24;

    /**
     * The question per route that just succeeded. Counter sales are left out:
     * a popup there would hold up the line.
     */
    public const array QUESTIONS = [
        'checkout' => 'Gimana rasanya memesan di SmeCart?',
        'orders.complete' => 'Pesananmu selesai. Gimana pengalaman belanjamu?',
        'catalog.reviews.store' => 'Gampang nggak menulis ulasan di SmeCart?',
        'consignments.store' => 'Gimana rasanya mengajukan titip jual?',
        'seller-application.store' => 'Gimana rasanya mendaftar jadi penjual?',
        'seller.products.store' => 'Gimana rasanya menambah produk?',
        'seller.products.import.store' => 'Gimana rasanya mengimpor produk?',
        'seller.orders.update-status' => 'Gimana rasanya mengurus pesanan di SmeCart?',
        'seller.inventory.receipts.store' => 'Gimana rasanya mencatat stok masuk?',
        'picket.up-jurusan.report.store' => 'Laporan terkirim. Gimana piketmu hari ini pakai SmeCart?',
        'picket.up-jurusan.consignments.receive' => 'Gimana rasanya menerima barang titipan?',
        'picket.orders.payment.approve' => 'Gimana rasanya melayani pesanan online?',
        'admin-jurusan.consignments.approve' => 'Gimana rasanya memeriksa titipan?',
        'admin-jurusan.consignments.payout' => 'Gimana rasanya mencairkan hasil titipan?',
        'admin-jurusan.products.store' => 'Gimana rasanya menambah produk unit?',
        'admin-jurusan.unit.hours' => 'Gimana rasanya mengatur unit?',
        'admin.products.moderation.approve' => 'Gimana rasanya memeriksa produk?',
        'admin.reviews.approve' => 'Gimana rasanya memeriksa ulasan?',
        'admin.seller-applications.approve' => 'Gimana rasanya memeriksa pengajuan penjual?',
        'admin.users.members.import' => 'Gimana rasanya mengimpor data warga sekolah?',
        'admin.orders.force-complete' => 'Gimana rasanya mengurus pesanan?',
    ];

    public static function enabled(): bool
    {
        return Setting::query()->where('key', self::SETTING)->value('value') !== '0';
    }

    public static function setEnabled(bool $enabled): void
    {
        Setting::query()->updateOrCreate(['key' => self::SETTING], ['value' => $enabled ? '1' : '0']);
    }

    /**
     * The question to ask now, or null when this person was asked recently,
     * does not want to be asked, or the popup is switched off.
     */
    public static function ask(User $user, ?string $route): ?string
    {
        $question = self::QUESTIONS[$route] ?? null;

        if ($question === null
            || $user->feedback_muted
            || $user->feedback_asked_at?->isAfter(now()->subHours(self::HOURS_BETWEEN))
            || ! self::enabled()) {
            return null;
        }

        self::remember($user);

        return $question;
    }

    /** They were asked, or just told us: leave them alone for a while. */
    public static function remember(User $user): void
    {
        $user->forceFill(['feedback_asked_at' => now()])->saveQuietly();
    }
}
