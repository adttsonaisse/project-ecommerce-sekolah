import { HandCoins, ShieldQuestion, Undo2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ReasonFormDialog } from '@/components/reason-form-dialog';
import { Button } from '@/components/ui/button';
import { WorkspaceStatusBadge } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { REFUND_TONE } from '@/lib/refund';
import type { Refund } from '@/lib/refund';
import { destroy, escalate, store } from '@/routes/orders/refund';

export type BuyerRefund = Refund & {
    item_id: number;
    name: string;
    quantity: number;
};

/** Asking for money back, per item of a paid order. */
export function RefundSection({ refunds }: { refunds: BuyerRefund[] }) {
    const shown = refunds.filter(
        (refund) => refund.status !== null || refund.can.request,
    );

    if (shown.length === 0) {
        return null;
    }

    return (
        <section className="rounded-[24px] bg-white p-5 sm:p-6">
            <h2 className="font-heading text-[17px] font-extrabold text-ink">
                Uang kembali
            </h2>
            <p className="text-sm text-subtle">
                Bisa diajukan sampai 3 hari setelah barang diterima.
            </p>

            <ul className="mt-4 flex flex-col gap-3">
                {shown.map((refund) => (
                    <RefundRow key={refund.item_id} refund={refund} />
                ))}
            </ul>
        </section>
    );
}

function RefundRow({ refund }: { refund: BuyerRefund }) {
    const amount = formatRupiah(refund.amount);
    const summary = `${refund.name} · ${refund.quantity}× · ${amount}`;

    return (
        <li className="flex flex-col gap-3 rounded-[16px] bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold break-words text-ink">
                        {refund.name}
                    </p>
                    {refund.status && (
                        <WorkspaceStatusBadge
                            tone={REFUND_TONE[refund.status.code]}
                            label={refund.status.label}
                        />
                    )}
                </div>
                <p className="text-xs font-medium text-subtle tabular-nums">
                    {refund.quantity}× · {amount}
                </p>
                {refund.reason && (
                    <p className="text-xs leading-5 break-words text-ink">
                        <span className="font-bold">Alasanmu:</span>{' '}
                        {refund.reason}
                    </p>
                )}
                {refund.response && (
                    <p className="text-xs leading-5 break-words text-ink">
                        <span className="font-bold">Jawaban:</span>{' '}
                        {refund.response}
                    </p>
                )}
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
                {refund.can.request && (
                    <ReasonFormDialog
                        trigger={
                            <Button
                                type="button"
                                variant="outline"
                                className="rounded-full"
                            >
                                <Undo2 className="size-4" aria-hidden="true" />
                                Minta uang kembali
                            </Button>
                        }
                        form={store.form(refund.item_id)}
                        field="reason"
                        title="Minta uang kembali?"
                        description={summary}
                        reasons={[
                            'Barang rusak',
                            'Barang tidak sesuai',
                            'Barang belum juga diterima',
                            'Salah pesan',
                        ]}
                        messageLabel="Ceritakan masalahnya"
                        messagePlaceholder="Contoh: bungkusnya sobek saat diterima"
                        notice="Penjual menjawab dulu. Kalau ditolak atau tidak dijawab 2 hari, kamu bisa minta bantuan admin. Fotonya kirim lewat chat."
                        submitLabel="Ajukan"
                        icon={HandCoins}
                        submitIcon={HandCoins}
                        tone="brand"
                    />
                )}
                {refund.can.withdraw && (
                    <ConfirmDialog
                        icon={Undo2}
                        tone="danger"
                        title="Batalkan permintaan?"
                        description={summary}
                        url={destroy(refund.item_id).url}
                        data={{ _method: 'delete' }}
                        submitLabel="Batalkan permintaan"
                    >
                        <Button
                            type="button"
                            variant="outline"
                            className="rounded-full"
                        >
                            Batalkan permintaan
                        </Button>
                    </ConfirmDialog>
                )}
                {refund.can.escalate && (
                    <ConfirmDialog
                        icon={ShieldQuestion}
                        tone="warning"
                        title="Minta bantuan admin?"
                        description="Admin akan membaca alasanmu dan jawaban penjual, lalu memutuskan. Keputusan admin tidak bisa diubah."
                        url={escalate(refund.item_id).url}
                        submitLabel="Minta bantuan admin"
                    >
                        <Button type="button" className="rounded-full">
                            Minta bantuan admin
                        </Button>
                    </ConfirmDialog>
                )}
            </div>
        </li>
    );
}
