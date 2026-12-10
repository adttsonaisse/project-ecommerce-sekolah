import { HandCoins, Undo2, X } from 'lucide-react';
import { ConfirmDialog } from '@/components/confirm-dialog';
import { ReasonFormDialog } from '@/components/reason-form-dialog';
import { Button } from '@/components/ui/button';
import { ModalSummary } from '@/components/ui/modal-kit';
import { WorkspaceStatusBadge } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { REFUND_TONE } from '@/lib/refund';
import type { Refund } from '@/lib/refund';
import { cn } from '@/lib/utils';
import type { RouteFormDefinition } from '@/wayfinder';

/**
 * Where whoever took a buyer's cash answers a refund, or cancels a paid
 * order by handing the money back.
 */
export function SellerRefundPanel({
    refund,
    buyer,
    product,
    payForm,
    rejectForm,
    className,
}: {
    refund: Refund;
    buyer: string;
    product: string;
    payForm: RouteFormDefinition<'post'>;
    rejectForm: RouteFormDefinition<'post'>;
    className?: string;
}) {
    if (refund.status === null && !refund.can.pay) {
        return null;
    }

    const amount = formatRupiah(refund.amount);
    const handOver = `Serahkan ${amount} ke ${buyer} dulu, baru catat di sini. Barang kembali ke stok, jadi kurangi stoknya kalau barangnya rusak.`;

    return (
        <div
            className={cn(
                'flex flex-col gap-3 rounded-[20px] bg-canvas p-4',
                className,
            )}
        >
            <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                <div className="min-w-0">
                    <p className="text-[13px] font-bold text-ink">
                        Uang kembali
                    </p>
                    <p className="text-xs font-medium text-subtle tabular-nums">
                        {refund.status
                            ? amount
                            : `Batalkan pesanan lunas ini dan kembalikan ${amount}`}
                    </p>
                </div>
                {refund.status && (
                    <WorkspaceStatusBadge
                        tone={REFUND_TONE[refund.status.code]}
                        label={
                            refund.status.code === 'requested'
                                ? 'Menunggu jawabanmu'
                                : refund.status.label
                        }
                    />
                )}
            </div>

            {refund.reason && (
                <p className="text-xs leading-5 font-medium break-words text-ink">
                    <span className="font-bold">Alasan:</span> {refund.reason}
                </p>
            )}
            {refund.response && (
                <p className="text-xs leading-5 font-medium break-words text-ink">
                    <span className="font-bold">Jawaban:</span>{' '}
                    {refund.response}
                </p>
            )}

            {refund.can.pay && (
                <div className="flex flex-wrap gap-2">
                    {refund.can.reject && (
                        <ReasonFormDialog
                            trigger={
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="flex-1 rounded-full"
                                >
                                    Tolak
                                </Button>
                            }
                            form={rejectForm}
                            field="reason"
                            title="Tolak uang kembali?"
                            description={`${buyer} · ${product}`}
                            reasons={[
                                'Barang sudah dipakai atau dimakan',
                                'Barang sesuai pesanan',
                                'Masalahnya belum jelas',
                            ]}
                            messageLabel="Pesan untuk pembeli"
                            messagePlaceholder="Jelaskan kenapa ditolak"
                            notice="Pembeli masih bisa meminta admin yang memutuskan."
                            submitLabel="Tolak"
                            icon={X}
                        />
                    )}
                    {refund.status === null ? (
                        <ReasonFormDialog
                            trigger={
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="flex-1 rounded-full"
                                >
                                    <Undo2
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Batalkan & kembalikan uang
                                </Button>
                            }
                            form={payForm}
                            field="reason"
                            title="Batalkan dan kembalikan uang?"
                            description={`${buyer} · ${product} · ${amount}`}
                            reasons={[
                                'Stok habis',
                                'Barang rusak',
                                'Pembeli minta dibatalkan',
                            ]}
                            messageLabel="Pesan untuk pembeli"
                            messagePlaceholder="Jelaskan kenapa dibatalkan"
                            notice={handOver}
                            submitLabel="Uang sudah diserahkan"
                            icon={HandCoins}
                            submitIcon={HandCoins}
                        />
                    ) : (
                        <ConfirmDialog
                            icon={HandCoins}
                            title="Kembalikan uang?"
                            description={handOver}
                            url={payForm.action}
                            body={
                                <ModalSummary
                                    rows={[
                                        { label: 'Pembeli', value: buyer },
                                        { label: 'Barang', value: product },
                                        {
                                            label: 'Uang dikembalikan',
                                            value: amount,
                                            strong: true,
                                        },
                                    ]}
                                />
                            }
                            submitLabel="Uang sudah diserahkan"
                        >
                            <Button
                                type="button"
                                className="flex-1 rounded-full"
                            >
                                <HandCoins
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Kembalikan uang
                            </Button>
                        </ConfirmDialog>
                    )}
                </div>
            )}
        </div>
    );
}
