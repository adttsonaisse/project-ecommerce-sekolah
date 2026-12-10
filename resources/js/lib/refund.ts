import type { StatusTone } from '@/components/workspace/workspace-status-badge';

export type Refund = {
    amount: number;
    reason: string | null;
    status: { code: string; label: string } | null;
    response: string | null;
    can: {
        request: boolean;
        withdraw: boolean;
        escalate: boolean;
        pay: boolean;
        reject: boolean;
    };
};

/** The buyer is waiting for whoever took the money. */
export const needsAnswer = (refund?: Refund) =>
    refund?.status?.code === 'requested' || refund?.status?.code === 'ordered';

export const REFUND_TONE: Record<string, StatusTone> = {
    requested: 'warning',
    rejected: 'danger',
    escalated: 'warning',
    ordered: 'info',
    paid: 'success',
    closed: 'danger',
};
