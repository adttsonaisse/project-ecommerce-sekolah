export type StoreConsignmentStatus =
    'applied' | 'offered' | 'active' | 'declined' | 'ended';

/** Goods someone sells through another person's store. */
export type StoreConsignment = {
    id: number;
    store: string;
    consignor: {
        id: number | null;
        name: string;
        detail: string;
        type: 'student' | 'staff' | 'outside';
    };
    product_id: number | null;
    product_name: string;
    product_status: string | null;
    stock: number;
    price: number;
    /** Lower than the agreed price while an afternoon discount runs. */
    price_now: number;
    can_discount: boolean;
    daily_quantity: number;
    commission_rate: number | null;
    unsold: 'return' | 'discount' | null;
    status: { code: StoreConsignmentStatus; label: string };
    note: string | null;
    response: string | null;
    created_at: string | null;
    sold: number;
    gross: number;
    commission: number;
    paid: number;
    last_payout: { method: string; date: string | null } | null;
    unpaid: number;
};

export const CONSIGNMENT_TAG: Record<StoreConsignmentStatus, string> = {
    applied: 'bg-[#FEF3C7] text-[#B45309]',
    offered: 'bg-[#DBEAFE] text-[#1D4ED8]',
    active: 'bg-[#DCFCE7] text-[#15803D]',
    declined: 'bg-[#FEE2E2] text-[#B91C1C]',
    ended: 'bg-line text-[#475569]',
};

export const UNSOLD_LABEL = {
    return: 'Dikembalikan setelah 14.00',
    discount: 'Diskon setelah 13.00',
};

export function paidNote(item: StoreConsignment) {
    if (item.last_payout === null) {
        return null;
    }

    const date = item.last_payout.date
        ? new Date(item.last_payout.date).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              timeZone: 'Asia/Jakarta',
          })
        : '';

    return `${date} · ${item.last_payout.method}`.trim();
}

/** The store's cut of one item. */
export const cutOf = (price: number, rate: number) =>
    Math.round((price * rate) / 100);
