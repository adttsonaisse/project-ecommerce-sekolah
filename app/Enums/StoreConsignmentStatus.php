<?php

namespace App\Enums;

enum StoreConsignmentStatus: string
{
    /** The consignor asked the store. */
    case Applied = 'applied';

    /** The store sent its terms and waits for the consignor. */
    case Offered = 'offered';

    case Active = 'active';

    case Declined = 'declined';

    case Ended = 'ended';

    public function label(): string
    {
        return match ($this) {
            self::Applied => 'Pengajuan baru',
            self::Offered => 'Menunggu setuju',
            self::Active => 'Aktif',
            self::Declined => 'Ditolak',
            self::Ended => 'Selesai',
        };
    }
}
