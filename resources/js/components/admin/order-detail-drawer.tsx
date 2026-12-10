import {
    Ban,
    CheckCircle2,
    HandCoins,
    Info,
    Package,
    Receipt,
    ScanEye,
} from 'lucide-react';
import { useState } from 'react';
import { ReasonFormDialog } from '@/components/reason-form-dialog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalGroup, ModalHead, ModalNotice } from '@/components/ui/modal-kit';
import { WorkspaceStatusBadge } from '@/components/workspace';
import { initialsOf } from '@/lib/avatar-tone';
import { formatRupiah } from '@/lib/format';
import { productImageUrl } from '@/lib/product-image';
import { REFUND_TONE } from '@/lib/refund';
import { cn } from '@/lib/utils';
import { cancel, forceComplete, markReview } from '@/routes/admin/orders';
import {
    approve as approveRefund,
    reject as rejectRefund,
} from '@/routes/admin/refunds';

type CodeLabel = { code: string; label: string };

export type AdminOrder = {
    id: number;
    code: string;
    status: CodeLabel;
    liveness: {
        code: string;
        requires_manual_review: boolean;
        requires_manual_review_reason: string | null;
    };
    total_price: number;
    delivery_fee: number;
    pickup_location: string | null;
    cancelled_at: string | null;
    cancel_reason: string | null;
    can: { cancel: boolean; complete: boolean; review: boolean };
    payment: {
        status: CodeLabel;
        method: CodeLabel;
        proof_url: string | null;
        confirmed_at: string | null;
        rejection_reason: string | null;
    };
    items_count: number;
    buyer: { id: number; name: string; email: string; class: string | null };
    items: {
        id: number;
        product_name: string;
        quantity: number;
        subtotal: number;
        image: string | null;
        status_changed_at: string | null;
        status: CodeLabel;
        payment: { status: CodeLabel; method: CodeLabel };
        seller: { id: number | null; name: string | null };
        refund: {
            status: CodeLabel;
            amount: number;
            reason: string;
            response: string | null;
        } | null;
    }[];
    created_at: string | null;
};

type Action = 'cancel' | 'complete' | 'review';

const formatTime = (value: string) =>
    new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));

/** SmeCart "SA Orders · Detail". */
export function OrderDetailDrawer({
    order,
    open,
    onOpenChange,
}: {
    order: AdminOrder | undefined;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const [action, setAction] = useState<Action>();

    // One popup at a time: an action closes the drawer behind it.
    const ask = (next: Action) => {
        onOpenChange(false);
        setAction(next);
    };
    const actionProps = {
        open: true,
        onOpenChange: (isOpen: boolean) => !isOpen && setAction(undefined),
        description: order && `${order.code} · ${order.buyer.name}`,
    };

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                {order && (
                    <DialogContent variant="drawer">
                        <OrderDetailBody order={order} onAction={ask} />
                    </DialogContent>
                )}
            </Dialog>

            {order && action === 'cancel' && (
                <ReasonFormDialog
                    {...actionProps}
                    form={cancel.form(order.id)}
                    field="cancel_reason"
                    title="Batalkan pesanan ini?"
                    reasons={[
                        'Penjual tidak merespons',
                        'Pembeli meminta batal',
                        'Produk tidak sesuai aturan sekolah',
                    ]}
                    messageLabel="Pesan untuk pembeli dan penjual"
                    messagePlaceholder="Jelaskan kenapa pesanan dibatalkan"
                    notice="Stok dikembalikan. Uang tunai yang sudah dibayar dikembalikan langsung oleh penjual."
                    submitLabel="Batalkan pesanan"
                    icon={Ban}
                    submitIcon={Ban}
                />
            )}
            {order && action === 'complete' && (
                <ReasonFormDialog
                    {...actionProps}
                    form={forceComplete.form(order.id)}
                    field="reason"
                    title="Selesaikan pesanan ini?"
                    reasons={[
                        'Barang sudah diterima pembeli',
                        'Pembeli lupa konfirmasi penerimaan',
                    ]}
                    messageLabel="Catatan"
                    messagePlaceholder="Contoh: sudah dicek ke pembeli dan petugas piket"
                    notice="Hanya barang yang sudah lunas dan siap diambil yang diselesaikan."
                    submitLabel="Selesaikan"
                    icon={CheckCircle2}
                    submitIcon={CheckCircle2}
                    tone="brand"
                />
            )}
            {order && action === 'review' && (
                <ReasonFormDialog
                    {...actionProps}
                    form={markReview.form(order.id)}
                    field="reason"
                    title="Tandai untuk ditinjau?"
                    reasons={[
                        'Pesanan macet terlalu lama',
                        'Ada laporan dari pembeli',
                        'Pembayaran perlu dicek',
                    ]}
                    messageLabel="Catatan"
                    messagePlaceholder="Apa yang perlu dicek?"
                    notice="Pembeli dan penjual diberi tahu bahwa pesanan ini sedang ditinjau."
                    submitLabel="Tandai"
                    icon={ScanEye}
                    submitIcon={ScanEye}
                    tone="warning"
                />
            )}
        </>
    );
}

function OrderDetailBody({
    order,
    onAction,
}: {
    order: AdminOrder;
    onAction: (action: Action) => void;
}) {
    const sellers = [
        ...new Set(order.items.map((item) => item.seller.name ?? '–')),
    ];
    const timeline = [
        { at: order.created_at, text: 'Pesanan dibuat' },
        { at: order.payment.confirmed_at, text: 'Pembayaran dikonfirmasi' },
        ...order.items
            .filter((item) => item.status.code !== 'pending')
            .map((item) => ({
                at: item.status_changed_at,
                text: `${item.product_name} · ${item.status.label}`,
            })),
        {
            at: order.cancelled_at,
            text: order.cancel_reason
                ? `Dibatalkan: ${order.cancel_reason}`
                : 'Pesanan dibatalkan',
            danger: true,
        },
    ]
        .filter((step): step is typeof step & { at: string } =>
            Boolean(step.at),
        )
        .sort((a, b) => a.at.localeCompare(b.at));
    const notice = order.liveness.requires_manual_review
        ? `Ditandai untuk ditinjau.${order.liveness.requires_manual_review_reason ? ` ${order.liveness.requires_manual_review_reason}` : ''}`
        : order.liveness.code === 'stuck'
          ? 'Pesanan ini macet terlalu lama tanpa perkembangan.'
          : null;

    return (
        <>
            <ModalHead
                icon={Receipt}
                aside={
                    <WorkspaceStatusBadge
                        status={order.status.code}
                        label={order.status.label}
                    />
                }
            >
                <DialogTitle className="break-all sm:text-lg">
                    {order.code}
                </DialogTitle>
                <DialogDescription>
                    {[
                        order.created_at && formatTime(order.created_at),
                        `${order.payment.method.label} · ${order.payment.status.label}`,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </DialogDescription>
            </ModalHead>

            <div className="grid grid-cols-2 gap-2.5">
                <Party
                    label="Pembeli"
                    name={order.buyer.name}
                    meta={order.buyer.class ?? order.buyer.email}
                />
                <Party
                    label="Penjual"
                    name={sellers[0] ?? '–'}
                    meta={
                        sellers.length > 1
                            ? `+${sellers.length - 1} penjual lain`
                            : `${order.items_count} barang`
                    }
                />
            </div>

            <ModalGroup label="Barang">
                <ul className="flex flex-col gap-2.5">
                    {order.items.map((item) => {
                        const image = productImageUrl(item.image);

                        return (
                            <li
                                key={item.id}
                                className="flex items-center gap-3"
                            >
                                <span className="grid h-[53px] w-10 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-line text-subtle">
                                    {image ? (
                                        <img
                                            src={image}
                                            alt=""
                                            className="size-full object-cover"
                                        />
                                    ) : (
                                        <Package
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    )}
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-[13px] font-bold text-ink">
                                        {item.product_name}
                                    </span>
                                    <span className="block text-xs font-medium text-subtle">
                                        {item.quantity} × · {item.status.label}{' '}
                                        · {item.payment.status.label}
                                    </span>
                                </span>
                                <span className="text-[13px] font-bold text-ink tabular-nums">
                                    {formatRupiah(item.subtotal)}
                                </span>
                            </li>
                        );
                    })}
                </ul>
                <dl className="mt-1 flex flex-col gap-1.5 border-t border-line pt-2.5 text-xs">
                    <Row
                        label="Subtotal"
                        value={formatRupiah(
                            order.items.reduce(
                                (total, item) => total + item.subtotal,
                                0,
                            ),
                        )}
                    />
                    <Row
                        label={
                            order.pickup_location
                                ? `Antar · ${order.pickup_location}`
                                : 'Biaya antar'
                        }
                        value={formatRupiah(order.delivery_fee)}
                    />
                    <div className="flex items-center justify-between gap-3">
                        <dt className="font-extrabold text-ink">Total</dt>
                        <dd className="text-[15px] font-extrabold text-ink tabular-nums">
                            {formatRupiah(order.total_price)}
                        </dd>
                    </div>
                </dl>
            </ModalGroup>

            {order.items.map(
                (item) =>
                    item.refund && (
                        <RefundGroup
                            key={item.id}
                            item={item}
                            refund={item.refund}
                            buyer={order.buyer.name}
                        />
                    ),
            )}

            {timeline.length > 0 && (
                <ModalGroup label="Riwayat">
                    <ol className="flex flex-col gap-2.5">
                        {timeline.map((step) => {
                            const danger = 'danger' in step;

                            return (
                                <li
                                    key={`${step.at}-${step.text}`}
                                    className="flex items-center gap-2.5"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'size-2 shrink-0 rounded-full',
                                            danger ? 'bg-danger' : 'bg-brand',
                                        )}
                                    />
                                    <span
                                        className={cn(
                                            'min-w-0 flex-1 text-xs font-semibold',
                                            danger ? 'text-danger' : 'text-ink',
                                        )}
                                    >
                                        {step.text}
                                    </span>
                                    <span className="shrink-0 text-[11px] font-medium text-subtle tabular-nums">
                                        {formatTime(step.at)}
                                    </span>
                                </li>
                            );
                        })}
                    </ol>
                </ModalGroup>
            )}

            {notice && <ModalNotice icon={Info}>{notice}</ModalNotice>}

            {(order.can.cancel || order.can.complete || order.can.review) && (
                <DialogFooter>
                    {order.can.cancel && (
                        <Button
                            type="button"
                            variant="destructive"
                            className="mr-auto bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FECACA]"
                            onClick={() => onAction('cancel')}
                        >
                            Batalkan
                        </Button>
                    )}
                    {order.can.review && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onAction('review')}
                        >
                            Tandai ditinjau
                        </Button>
                    )}
                    {order.can.complete && (
                        <Button
                            type="button"
                            onClick={() => onAction('complete')}
                        >
                            <CheckCircle2
                                className="size-4"
                                aria-hidden="true"
                            />
                            Selesaikan
                        </Button>
                    )}
                </DialogFooter>
            )}
        </>
    );
}

function RefundGroup({
    item,
    refund,
    buyer,
}: {
    item: AdminOrder['items'][number];
    refund: NonNullable<AdminOrder['items'][number]['refund']>;
    buyer: string;
}) {
    const summary = `${buyer} · ${item.product_name} · ${formatRupiah(refund.amount)}`;

    return (
        <ModalGroup label={`Uang kembali · ${item.product_name}`}>
            <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-bold text-ink tabular-nums">
                    {formatRupiah(refund.amount)}
                </span>
                <WorkspaceStatusBadge
                    tone={REFUND_TONE[refund.status.code]}
                    label={refund.status.label}
                />
            </div>
            <p className="text-xs leading-5 font-medium break-words text-ink">
                <span className="font-bold">Alasan:</span> {refund.reason}
            </p>
            {refund.response && (
                <p className="text-xs leading-5 font-medium break-words text-ink">
                    <span className="font-bold">Jawaban:</span>{' '}
                    {refund.response}
                </p>
            )}
            {refund.status.code === 'escalated' && (
                <div className="flex gap-2">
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
                        form={rejectRefund.form(item.id)}
                        field="reason"
                        title="Tolak uang kembali?"
                        description={summary}
                        reasons={[
                            'Barang sesuai pesanan',
                            'Barang sudah dipakai atau dimakan',
                            'Bukti tidak cukup',
                        ]}
                        messageLabel="Pesan untuk pembeli"
                        messagePlaceholder="Jelaskan kenapa ditolak"
                        notice="Keputusan ini tidak bisa diubah."
                        submitLabel="Tolak"
                    />
                    <ReasonFormDialog
                        trigger={
                            <Button
                                type="button"
                                className="flex-1 rounded-full"
                            >
                                Setujui
                            </Button>
                        }
                        form={approveRefund.form(item.id)}
                        field="reason"
                        title="Setujui uang kembali?"
                        description={summary}
                        reasons={[
                            'Barang rusak atau tidak sesuai',
                            'Barang tidak diterima pembeli',
                            'Penjual tidak menjawab',
                        ]}
                        messageLabel="Pesan untuk penjual"
                        messagePlaceholder="Jelaskan kenapa disetujui"
                        notice="Penjual diminta menyerahkan uangnya ke pembeli. Keputusan ini tidak bisa diubah."
                        submitLabel="Setujui"
                        icon={HandCoins}
                        submitIcon={CheckCircle2}
                        tone="brand"
                    />
                </div>
            )}
        </ModalGroup>
    );
}

function Party({
    label,
    name,
    meta,
}: {
    label: string;
    name: string;
    meta: string;
}) {
    return (
        <div className="flex min-w-0 items-center gap-2.5 rounded-[18px] bg-canvas p-3">
            <span
                className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-xs font-extrabold text-ink"
                aria-hidden="true"
            >
                {initialsOf(name)}
            </span>
            <span className="min-w-0">
                <span className="block text-[11px] font-medium text-subtle">
                    {label}
                </span>
                <span className="block truncate text-[13px] font-bold text-ink">
                    {name}
                </span>
                <span className="block truncate text-[11px] font-medium text-subtle">
                    {meta}
                </span>
            </span>
        </div>
    );
}

function Row({ label, value }: { label: string; value: string }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <dt className="font-medium text-subtle">{label}</dt>
            <dd className="font-extrabold text-ink tabular-nums">{value}</dd>
        </div>
    );
}
