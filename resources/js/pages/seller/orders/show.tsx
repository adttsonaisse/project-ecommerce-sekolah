import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    MessageCircle,
    PackageCheck,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { OrderChatDialog } from '@/components/chat/order-chat-dialog';
import { SellerRefundPanel } from '@/components/orders/seller-refund-panel';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { formatDateID } from '@/lib/pre-order';
import type { Refund } from '@/lib/refund';
import { index as ordersIndex, updateStatus } from '@/routes/seller/orders';
import {
    pay as payRefund,
    reject as rejectRefund,
} from '@/routes/seller/orders/refund';

type OrderStatus =
    | 'pending'
    | 'in_production'
    | 'ready'
    | 'packed'
    | 'sent'
    | 'completed'
    | 'cancelled';

type PaymentStatus =
    'unpaid' | 'pending_confirmation' | 'paid' | 'rejected' | 'refunded';

type OrderDetailProps = {
    orderItem: {
        id: number;
        source?: 'online' | 'offline';
        code?: string;
        order_id: number | string;
        buyer: { id: number | null; name: string };
        chat?: {
            order_id: number;
            seller_id: number;
            buyer_id: number;
            buyer_name: string;
            conversation_id: number | null;
            unread_count: number;
        };
        picket?: { id: number; name: string };
        up_jurusan?: { id: number; name: string };
        product: {
            id: number;
            name: string;
            slug: string;
            category: { id: number; name: string; slug: string };
        };
        managed_by_up_jurusan: boolean;
        is_pre_order: boolean;
        pre_order_estimate_days: number | null;
        pre_order_deadline: string | null;
        pre_order_min_quantity: number | null;
        pre_order_note: string | null;
        product_name: string;
        variant_name?: string | null;
        buyer_note?: string | null;
        price: number;
        quantity: number;
        gross_amount?: number;
        commission_amount?: number;
        seller_amount?: number;
        subtotal: number;
        status: { code: OrderStatus; label: string };
        payment: {
            status: { code: PaymentStatus; label: string };
            method: { code: string; label: string };
            confirmed_at: string | null;
            rejection_reason: string | null;
        };
        refund?: Refund;
        created_at: string;
        cancelled_at?: string | null;
        cancel_reason?: string | null;
    };
};

const nextStatus = {
    pending: { code: 'packed', action: 'Tandai sudah dikemas' },
    in_production: { code: 'ready', action: 'Tandai sudah siap' },
    ready: { code: 'sent', action: 'Tandai sudah dikirim' },
    packed: { code: 'sent', action: 'Tandai sudah dikirim' },
} as const;

const nextActionFor = (orderItem: OrderDetailProps['orderItem']) => {
    if (
        orderItem.status.code === 'sent' ||
        orderItem.status.code === 'completed' ||
        orderItem.status.code === 'cancelled'
    ) {
        return null;
    }

    if (orderItem.is_pre_order && orderItem.status.code === 'pending') {
        return { code: 'in_production' as const, action: 'Mulai produksi' };
    }

    return nextStatus[orderItem.status.code as keyof typeof nextStatus] ?? null;
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

export default function SellerOrdersShow({ orderItem }: OrderDetailProps) {
    const { flash } = usePage().props as {
        flash: { success?: string; error?: string };
    };
    const [processing, setProcessing] = useState(false);
    const [paymentProcessing, setPaymentProcessing] = useState(false);
    const [paymentError, setPaymentError] = useState<string>();
    const [statusError, setStatusError] = useState<string>();
    const [chatDialogOpen, setChatDialogOpen] = useState(false);

    const isOffline = orderItem.source === 'offline';

    const advanceStatus = () => {
        if (
            isOffline ||
            orderItem.status.code === 'sent' ||
            orderItem.status.code === 'completed'
        ) {
            return;
        }

        const action = nextActionFor(orderItem);

        if (!action) {
            return;
        }

        setStatusError(undefined);
        router.put(
            updateStatus(orderItem.id),
            { status: action.code },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onError: (errors) =>
                    setStatusError((errors as Record<string, string>).status),
            },
        );
    };

    const approvePayment = () => {
        if (
            isOffline ||
            orderItem.managed_by_up_jurusan ||
            orderItem.payment.status.code === 'paid'
        ) {
            return;
        }

        setPaymentError(undefined);
        router.post(
            `/seller/orders/${orderItem.id}/payment/approve`,
            {},
            {
                preserveScroll: true,
                onStart: () => setPaymentProcessing(true),
                onFinish: () => setPaymentProcessing(false),
                onError: (errors) =>
                    setPaymentError((errors as Record<string, string>).payment),
            },
        );
    };

    const formattedTime = new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'full',
        timeStyle: 'short',
    }).format(new Date(orderItem.created_at));

    const details: Array<[string, React.ReactNode]> = [
        ['Nomor transaksi', orderItem.code ?? `#${orderItem.order_id}`],
        ['Pembeli', orderItem.buyer.name],
        ['Produk', orderItem.product_name],
        ...(orderItem.variant_name
            ? ([['Varian', orderItem.variant_name]] as Array<
                  [string, React.ReactNode]
              >)
            : []),
        ...(orderItem.buyer_note
            ? ([['Catatan pembeli', orderItem.buyer_note]] as Array<
                  [string, React.ReactNode]
              >)
            : []),
        ['Kategori', orderItem.product.category.name],
        ['Harga satuan', formatRupiah(orderItem.price)],
        ['Jumlah', String(orderItem.quantity)],
        ...(orderItem.is_pre_order
            ? ([
                  ['Sistem', 'Pre-Order'],
                  [
                      'Estimasi',
                      `${orderItem.pre_order_estimate_days ?? '-'} hari`,
                  ],
                  [
                      'Deadline PO',
                      orderItem.pre_order_deadline
                          ? formatDateID(orderItem.pre_order_deadline)
                          : '-',
                  ],
                  [
                      'Minimum kuota',
                      orderItem.pre_order_min_quantity
                          ? `${orderItem.pre_order_min_quantity} pesanan`
                          : '-',
                  ],
              ] as Array<[string, React.ReactNode]>)
            : []),
        [
            isOffline ? 'Hak seller' : 'Subtotal',
            formatRupiah(orderItem.subtotal),
        ],
        [
            'Pembayaran',
            `${orderItem.payment.status.label} (${orderItem.payment.method.label})`,
        ],
        ...(isOffline
            ? ([
                  ['Omzet POS', formatRupiah(orderItem.gross_amount ?? 0)],
                  ['Komisi UP', formatRupiah(orderItem.commission_amount ?? 0)],
                  ['Piket', orderItem.picket?.name ?? '-'],
                  ['UP Jurusan', orderItem.up_jurusan?.name ?? '-'],
              ] as Array<[string, React.ReactNode]>)
            : []),
        [
            'Waktu',
            <time key="waktu" dateTime={orderItem.created_at}>
                {formattedTime}
            </time>,
        ],
    ];

    return (
        <WorkspacePage maxWidth="3xl">
            <Head
                title={`Pesanan ${orderItem.code ?? `#${orderItem.order_id}`}`}
            />

            <WorkspaceHeader
                backHref={ordersIndex().url}
                backLabel="Daftar Pesanan"
                title={orderItem.code ?? `#${orderItem.order_id}`}
                description={
                    isOffline
                        ? 'Detail transaksi offline UP Jurusan.'
                        : 'Detail pemenuhan pesanan toko.'
                }
                badge={
                    <WorkspaceStatusBadge
                        status={orderItem.status.code}
                        label={orderItem.status.label}
                    />
                }
                actions={
                    !isOffline && orderItem.chat ? (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setChatDialogOpen(true)}
                            className="border-brand/30 bg-brand/10 font-semibold text-brand hover:bg-brand/15"
                        >
                            <MessageCircle
                                className="size-4"
                                aria-hidden="true"
                            />
                            Chat Pembeli
                            {orderItem.chat.unread_count > 0 && (
                                <span className="rounded-full bg-brand px-1.5 py-0.5 text-[11px] leading-none font-semibold text-white tabular-nums">
                                    {orderItem.chat.unread_count}
                                </span>
                            )}
                        </Button>
                    ) : undefined
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={statusError || paymentError || flash.error}
            />

            <WorkspaceSection
                title={
                    orderItem.variant_name
                        ? `${orderItem.product_name} · ${orderItem.variant_name}`
                        : orderItem.product_name
                }
                description={orderItem.product.slug}
                headerAction={
                    <WorkspaceStatusBadge
                        tone={isOffline ? 'success' : 'info'}
                        label={isOffline ? 'Transaksi POS' : 'Pesanan Online'}
                    />
                }
            >
                <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                    {details.map(([label, value]) => (
                        <div key={label}>
                            <dt className="text-xs font-medium tracking-wide text-subtle uppercase">
                                {label}
                            </dt>
                            <dd className="mt-1 font-medium text-ink">
                                {value}
                            </dd>
                        </div>
                    ))}
                </dl>

                <div className="mt-6 border-t border-line/60 pt-5">
                    {!isOffline && !orderItem.managed_by_up_jurusan && (
                        <div className="mb-5 flex flex-col gap-3 rounded-[16px] bg-canvas p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <p className="text-sm font-semibold text-ink">
                                    Pelunasan Tunai
                                </p>
                                <div className="mt-1.5">
                                    <WorkspaceStatusBadge
                                        status={orderItem.payment.status.code}
                                        label={orderItem.payment.status.label}
                                    />
                                </div>
                            </div>
                            {orderItem.payment.status.code !== 'paid' &&
                                orderItem.status.code !== 'cancelled' &&
                                orderItem.status.code !== 'completed' && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={paymentProcessing}
                                        onClick={approvePayment}
                                        className="min-h-11 border-[#16A34A]/30 bg-canvas font-semibold text-[#15803D] hover:bg-[#16A34A]/10 sm:min-h-9"
                                        aria-label="Tandai lunas"
                                    >
                                        {paymentProcessing ? (
                                            <Spinner
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        ) : (
                                            <CheckCircle2
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {paymentProcessing
                                            ? 'Memproses...'
                                            : 'Tandai Lunas'}
                                    </Button>
                                )}
                        </div>
                    )}

                    {!orderItem.managed_by_up_jurusan && orderItem.refund && (
                        <SellerRefundPanel
                            refund={orderItem.refund}
                            buyer={orderItem.buyer.name}
                            product={orderItem.product_name}
                            payForm={payRefund.form(orderItem.id)}
                            rejectForm={rejectRefund.form(orderItem.id)}
                            className="mb-5"
                        />
                    )}

                    {isOffline ? (
                        <p className="text-sm font-medium text-ink">
                            Transaksi ini dicatat dari POS piket UP Jurusan.
                            Seller menerima hak penjualan setelah komisi UP.
                        </p>
                    ) : orderItem.cancelled_at ? (
                        <div className="rounded-[16px] bg-[#FEE2E2] p-4 text-ink">
                            <p className="flex items-center gap-2 text-sm font-semibold text-[#B91C1C]">
                                <XCircle className="size-4 shrink-0 text-[#B91C1C]" />
                                Pesanan telah dibatalkan
                            </p>
                            <time
                                dateTime={orderItem.cancelled_at}
                                className="mt-1 block text-xs text-subtle"
                            >
                                {new Intl.DateTimeFormat('id-ID', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                }).format(new Date(orderItem.cancelled_at))}
                            </time>
                            {orderItem.cancel_reason && (
                                <p className="mt-2 flex gap-2 text-sm text-ink">
                                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#B91C1C]" />
                                    <span>
                                        <span className="font-semibold">
                                            Alasan:
                                        </span>{' '}
                                        {orderItem.cancel_reason}
                                    </span>
                                </p>
                            )}
                        </div>
                    ) : orderItem.managed_by_up_jurusan ? (
                        <p className="text-sm font-medium text-ink">
                            Status pengiriman dikelola oleh petugas piket UP
                            Jurusan.
                        </p>
                    ) : orderItem.status.code === 'completed' ? (
                        <p className="flex items-center gap-2 text-sm font-semibold text-[#15803D]">
                            <PackageCheck className="size-4" />
                            Fulfillment selesai.
                        </p>
                    ) : orderItem.status.code === 'sent' ? (
                        <p className="flex items-center gap-2 text-sm font-semibold text-brand">
                            <CheckCircle2 className="size-4" />
                            Pesanan sudah dikirim. Menunggu pembeli
                            mengonfirmasi barang diterima.
                        </p>
                    ) : orderItem.is_pre_order &&
                      orderItem.status.code === 'ready' ? (
                        <Button
                            type="button"
                            disabled={processing}
                            onClick={advanceStatus}
                            className="min-h-11 font-semibold sm:min-h-9"
                        >
                            {processing && <Spinner className="size-4" />}
                            {processing
                                ? 'Memproses...'
                                : 'Tandai Sudah Dikirim'}
                        </Button>
                    ) : nextActionFor(orderItem) ? (
                        <Button
                            type="button"
                            disabled={processing}
                            onClick={advanceStatus}
                            className="min-h-11 font-semibold sm:min-h-9"
                            aria-label={nextActionFor(orderItem)?.action}
                        >
                            {processing && <Spinner className="size-4" />}
                            {processing
                                ? 'Memproses...'
                                : nextActionFor(orderItem)?.action}
                        </Button>
                    ) : null}
                </div>
            </WorkspaceSection>

            {!isOffline && orderItem.chat && (
                <OrderChatDialog
                    open={chatDialogOpen}
                    onOpenChange={setChatDialogOpen}
                    target={{
                        orderId: orderItem.chat.order_id,
                        orderCode: orderItem.code ?? `#${orderItem.order_id}`,
                        sellerId: orderItem.chat.seller_id,
                        counterpartName: orderItem.chat.buyer_name,
                        counterpartRole: 'Pembeli',
                    }}
                />
            )}
        </WorkspacePage>
    );
}

SellerOrdersShow.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: ordersIndex() }],
};
