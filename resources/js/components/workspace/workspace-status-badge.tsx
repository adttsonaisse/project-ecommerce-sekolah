import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type StatusTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

const toneClasses: Record<StatusTone, string> = {
    info: 'bg-[#EDF4FC] text-[#004999] ring-1 ring-[#C7DEF9]',
    success: 'bg-[#DCFCE7] text-[#166534] ring-1 ring-[#BBF7D0]',
    warning: 'bg-[#FEF3C7] text-[#92400E] ring-1 ring-[#FDE68A]',
    danger: 'bg-[#FEE2E2] text-[#991B1B] ring-1 ring-[#FECACA]',
    neutral: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
};

const statusToneMap: Record<string, StatusTone> = {
    // Generic / Moderation / Application
    approved: 'success',
    active: 'success',
    paid: 'success',
    completed: 'success',
    received: 'success',
    submitted: 'success',
    ready: 'success',
    ready_for_pickup: 'success',
    low_stock: 'warning',
    pending: 'warning',
    pending_approval: 'warning',
    in_production: 'info',
    packed: 'info',
    sent: 'info',
    not_submitted: 'warning',
    unpaid: 'warning',
    awaiting_payment: 'warning',
    awaiting_pickup: 'info',
    draft: 'neutral',
    inactive: 'neutral',
    lifted: 'neutral',
    expired: 'neutral',
    none: 'neutral',
    no_picket: 'warning',
    rejected: 'danger',
    cancelled: 'danger',
    suspended: 'danger',
    permanent_ban: 'danger',
    checkout_ban: 'danger',
    listing_ban: 'danger',
    out_of_stock: 'danger',
};

const defaultStatusLabels: Record<string, string> = {
    pending: 'Menunggu',
    pending_approval: 'Menunggu Persetujuan',
    approved: 'Disetujui',
    received: 'Diterima',
    completed: 'Selesai',
    rejected: 'Ditolak',
    cancelled: 'Dibatalkan',
    paid: 'Lunas',
    unpaid: 'Belum Bayar',
    packed: 'Dikemas',
    sent: 'Dikirim',
    ready_for_pickup: 'Siap Diambil',
    in_production: 'Dalam Produksi',
    submitted: 'Sudah Dikirim',
    not_submitted: 'Belum Dikirim',
    no_picket: 'Belum Ada Piket',
    draft: 'Draft',
};

export function resolveStatusTone(status?: string | null): StatusTone {
    if (!status) {
        return 'neutral';
    }

    return statusToneMap[status.toLowerCase()] ?? 'neutral';
}

export function WorkspaceStatusBadge({
    status,
    tone,
    label,
    children,
    className,
}: {
    status?: string | null;
    tone?: StatusTone;
    label?: string;
    children?: ReactNode;
    className?: string;
}) {
    const resolvedTone = tone ?? resolveStatusTone(status);
    const displayText =
        children ??
        label ??
        (status
            ? (defaultStatusLabels[status.toLowerCase()] ?? status)
            : 'Tidak diketahui');

    return (
        <Badge
            variant="ghost"
            className={cn(
                'rounded-[6px] px-2.5 py-0.5 text-xs font-semibold',
                toneClasses[resolvedTone],
                className,
            )}
        >
            {displayText}
        </Badge>
    );
}
