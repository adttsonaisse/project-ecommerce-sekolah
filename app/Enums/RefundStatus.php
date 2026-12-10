<?php

namespace App\Enums;

enum RefundStatus: string
{
    /** The buyer asked, the seller has not answered. */
    case Requested = 'requested';

    /** The seller said no; the buyer may still ask an admin. */
    case Rejected = 'rejected';

    /** Waiting for an admin to decide. */
    case Escalated = 'escalated';

    /** An admin sided with the buyer; the seller must hand over the money. */
    case Ordered = 'ordered';

    /** The buyer has the money. */
    case Paid = 'paid';

    /** An admin sided with the seller. */
    case Closed = 'closed';

    public function label(): string
    {
        return match ($this) {
            self::Requested => 'Menunggu jawaban penjual',
            self::Rejected => 'Ditolak penjual',
            self::Escalated => 'Menunggu keputusan admin',
            self::Ordered => 'Disetujui admin, menunggu uang',
            self::Paid => 'Uang sudah dikembalikan',
            self::Closed => 'Ditolak admin',
        };
    }
}
