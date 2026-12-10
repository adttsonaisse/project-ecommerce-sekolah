import { router } from '@inertiajs/react';
import { Pause, Play } from 'lucide-react';
import { PauseSalesDialog, pauseStatus } from '@/components/pause-sales-dialog';

export type SalesPause = { until: string | null; message: string | null };

const buttonClass =
    'inline-flex h-11 items-center gap-2 rounded-full px-[18px] text-[13px] font-bold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none';

/** SmeCart "Pause Sales": stop new online orders for a while. */
export function PauseUnitButton({
    pause,
    openOrders,
    pauseUrl,
    resumeUrl,
}: {
    pause: SalesPause | null;
    /** Orders that still have to be prepared. */
    openOrders: number;
    pauseUrl: string;
    resumeUrl: string;
}) {
    if (pause) {
        return (
            <button
                type="button"
                title={pauseStatus(pause)}
                onClick={() =>
                    router.delete(resumeUrl, { preserveScroll: true })
                }
                className={`${buttonClass} bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]`}
            >
                <Play className="size-4" aria-hidden="true" />
                Buka pesanan lagi
            </button>
        );
    }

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
                openOrders > 0
                    ? `${openOrders} pesanan yang sudah masuk tetap harus disiapkan.`
                    : undefined
            }
            submitLabel="Jeda pesanan"
            url={pauseUrl}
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
