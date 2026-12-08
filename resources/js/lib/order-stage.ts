/**
 * Buyer-facing order stages (DESIGN.md §1): Preparing → Ready → Collected,
 * with Cancelled as the terminal alternative. The backend keeps its detailed
 * item statuses; this maps them onto the simplified stages for display.
 */
export type OrderStage = 'preparing' | 'ready' | 'collected' | 'cancelled';

export const ORDER_STAGE_LABEL: Record<OrderStage, string> = {
    preparing: 'Disiapkan',
    ready: 'Siap diambil',
    collected: 'Selesai',
    cancelled: 'Dibatalkan',
};

export const ORDER_STAGE_CLASS: Record<OrderStage, string> = {
    preparing: 'bg-brand-soft text-brand-strong',
    ready: 'bg-brand text-white',
    collected: 'bg-[#F1F5F9] text-[#334155]',
    cancelled: 'bg-[#FEE2E2] text-[#B91C1C]',
};

const ITEM_STATUS_STAGE: Record<string, OrderStage> = {
    pending: 'preparing',
    in_production: 'preparing',
    ready: 'ready',
    packed: 'ready',
    sent: 'ready',
    completed: 'collected',
    cancelled: 'cancelled',
};

export function stageFromItemStatus(code: string): OrderStage {
    return ITEM_STATUS_STAGE[code] ?? 'preparing';
}

/** Order stage from its item status codes: ready only when every open item is ready. */
export function stageFromItemStatuses(codes: string[]): OrderStage {
    const stages = codes.map(stageFromItemStatus);

    if (stages.length === 0) {
        return 'preparing';
    }

    if (stages.every((stage) => stage === 'cancelled')) {
        return 'cancelled';
    }

    const open = stages.filter(
        (stage) => stage !== 'cancelled' && stage !== 'collected',
    );

    if (open.length === 0) {
        return 'collected';
    }

    return open.every((stage) => stage === 'ready') ? 'ready' : 'preparing';
}
