import { router } from '@inertiajs/react';
import { Pause, Play } from 'lucide-react';
import { PauseSalesDialog, pauseStatus } from '@/components/pause-sales-dialog';
import { pause as pauseSales, resume } from '@/routes/picket/sales';

export type SalesPause = { until: string | null; message: string | null };

const buttonClass =
    'inline-flex h-11 items-center gap-2 rounded-full px-[18px] text-[13px] font-bold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none';

/** SmeCart "Picket · Pause Sales": stop new online orders for a while. */
export function PauseUnitButton({
    pause,
    orders,
}: {
    pause: SalesPause | null;
    orders: { status: { code: string } }[];
}) {
    if (pause) {
        return (
            <button
                type="button"
                title={pauseStatus(pause)}
                onClick={() =>
                    router.delete(resume().url, { preserveScroll: true })
                }
                className={`${buttonClass} bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]`}
            >
                <Play className="size-4" aria-hidden="true" />
                Buka pesanan lagi
            </button>
        );
    }

    const open = orders.filter(
        ({ status }) => !['completed', 'cancelled'].includes(status.code),
    ).length;

    return (
        <PauseSalesDialog
            title="Jeda pesanan online?"
            description="Pembeli tidak bisa memesan dari unit ini selama dijeda"
            durations={[
                { value: '30m', label: '30 menit' },
                { value: 'today', label: 'Sisa hari ini' },
                { value: 'manual', label: 'Sampai saya buka' },
            ]}
            messageLabel="Alasan yang dilihat pembeli"
            messageOptions={[
                'Konter sedang ramai.',
                'Stok sedang dihitung.',
                'Petugas sedang istirahat.',
            ]}
            notice={
                open > 0
                    ? `${open} pesanan yang sudah masuk tetap harus disiapkan.`
                    : undefined
            }
            submitLabel="Jeda pesanan"
            url={pauseSales().url}
        >
            <button
                type="button"
                className={`${buttonClass} bg-white text-ink hover:bg-white/70`}
            >
                <Pause className="size-4" aria-hidden="true" />
                Jeda pesanan
            </button>
        </PauseSalesDialog>
    );
}
