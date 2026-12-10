import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    ExternalLink,
    MessageCircle,
    Store,
    XCircle,
} from 'lucide-react';
import { useState } from 'react';
import { BuyerCancelOrderDialog } from '@/components/buyer/cancel-order-dialog';
import { RefundSection } from '@/components/buyer/refund-section';
import type { BuyerRefund } from '@/components/buyer/refund-section';
import { OrderChatDialog } from '@/components/chat/order-chat-dialog';
import type { OrderChatDialogTarget } from '@/components/chat/order-chat-dialog';
import { BuyerNote } from '@/components/product/buyer-note';
import { VariantTag } from '@/components/product/variant-tag';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    WorkspaceFlashBanner,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { formatDateID } from '@/lib/pre-order';
import { safeMediaUrl } from '@/lib/url';
import {
    complete as completeOrder,
    index as ordersIndex,
} from '@/routes/orders';
import type { OrderChatSellerTarget } from '@/types/chat';

type BuyerOrder = {
    id: number;
    code: string;
    status: { code: string; label: string };
    can_complete: boolean;
    can_cancel: boolean;
    cancelled_at: string | null;
    cancel_reason: string | null;
    cancellable_items: Array<{
        id: number;
        name: string;
        quantity: number;
    }>;
    payment: {
        status: { code: string; label: string };
        method: { code: string; label: string };
        proof_url: string | null;
        confirmed_at: string | null;
        rejection_reason: string | null;
    };
    total_price: number;
    delivery_fee: number;
    delivery_fee_min_spend: number | null;
    items_total: number;
    items: {
        id: number;
        product_name: string;
        variant_name: string | null;
        buyer_note?: string | null;
        price: number;
        quantity: number;
        subtotal: number;
        is_pre_order: boolean;
        pre_order_estimate_days: number | null;
        pre_order_deadline: string | null;
        pre_order_min_quantity: number | null;
        pre_order_note: string | null;
        status: { code: string; label: string };
        payment: {
            status: { code: string; label: string };
            method: { code: string; label: string };
        };
        seller: { id: number | null; name: string | null };
        seller_user_id: number | null;
    }[];
    refunds: BuyerRefund[];
    chat_sellers?: OrderChatSellerTarget[];
    created_at: string | null;
};

type Props = {
    order: BuyerOrder;
};

const formatDate = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              dateStyle: 'medium',
              timeStyle: 'short',
          }).format(new Date(value))
        : '-';

export default function BuyerOrdersShow({ order }: Props) {
    const { flash } = usePage().props;
    const proofUrl = safeMediaUrl(order.payment.proof_url);
    const [chatDialogOpen, setChatDialogOpen] = useState(false);
    const [chatTarget, setChatTarget] = useState<OrderChatDialogTarget | null>(
        null,
    );
    const chatSellers = order.chat_sellers ?? [];
    const chatSellerMap = new Map(
        chatSellers.map((entry) => [entry.seller_id, entry]),
    );
    const singleChatSeller =
        chatSellers.length === 1 ? chatSellers[0] : undefined;

    const openSellerChat = (seller: OrderChatSellerTarget) => {
        setChatTarget({
            orderId: order.id,
            orderCode: order.code,
            sellerId: seller.seller_id,
            counterpartName: seller.seller_name,
            counterpartRole: 'Penjual',
        });
        setChatDialogOpen(true);
    };

    const [cancelOpen, setCancelOpen] = useState(false);

    return (
        <>
            <Head title={`Pesanan ${order.code}`} />

            <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                <header className="flex flex-col justify-between gap-4 border-b border-line/60 pb-5 sm:flex-row sm:items-end">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="font-heading text-2xl font-extrabold text-ink sm:text-3xl">
                                Detail Pesanan {order.code}
                            </h1>
                            <WorkspaceStatusBadge
                                status={order.status.code}
                                label={order.status.label}
                            />
                        </div>
                        <p className="text-sm text-subtle">
                            Dibuat pada {formatDate(order.created_at)}.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {singleChatSeller && (
                            <Button
                                type="button"
                                onClick={() => openSellerChat(singleChatSeller)}
                                className="rounded-full"
                            >
                                <MessageCircle
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Chat Penjual
                                {singleChatSeller.unread_count > 0 && (
                                    <span className="rounded-full bg-canvas px-1.5 py-0.5 text-[11px] leading-none font-semibold text-brand tabular-nums">
                                        {singleChatSeller.unread_count}
                                    </span>
                                )}
                            </Button>
                        )}
                        <Button
                            asChild
                            variant="outline"
                            className="w-fit rounded-full border-line"
                        >
                            <Link href={ordersIndex()}>
                                <ArrowLeft
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Semua Pesanan
                            </Link>
                        </Button>
                    </div>
                </header>

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                {/* Summary Card */}
                <section className="rounded-[24px] border-0 bg-white p-5 sm:p-6">
                    <h2 className="font-heading text-[17px] font-extrabold text-ink">
                        Ringkasan Pesanan
                    </h2>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-[16px] bg-canvas p-4">
                            <p className="text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                                Status Pesanan
                            </p>
                            <div className="mt-2">
                                <WorkspaceStatusBadge
                                    status={order.status.code}
                                    label={order.status.label}
                                />
                            </div>
                        </div>

                        <div className="rounded-[16px] bg-canvas p-4">
                            <p className="text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                                Jumlah Produk
                            </p>
                            <p className="mt-1.5 font-heading text-xl font-extrabold text-ink tabular-nums">
                                {order.items.length} item
                            </p>
                        </div>

                        <div className="rounded-[16px] bg-canvas p-4">
                            <p className="text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                                Pembayaran
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                <WorkspaceStatusBadge
                                    status={order.payment.status.code}
                                    label={order.payment.status.label}
                                />
                                <span className="text-xs font-medium text-subtle">
                                    {order.payment.method.label}
                                </span>
                            </div>
                            {proofUrl && (
                                <a
                                    href={proofUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-brand hover:underline sm:min-h-8"
                                >
                                    <ExternalLink
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Lihat Bukti Pembayaran
                                </a>
                            )}
                            {order.payment.rejection_reason && (
                                <p className="mt-2 rounded-[16px] bg-[#FEE2E2] px-2.5 py-1.5 text-xs text-[#B91C1C]">
                                    {order.payment.rejection_reason}
                                </p>
                            )}
                        </div>

                        <div className="rounded-[16px] bg-canvas p-4">
                            <p className="text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                                Total Pembayaran
                            </p>
                            <p className="mt-1.5 font-heading text-xl font-extrabold text-ink tabular-nums">
                                {formatRupiah(order.total_price)}
                            </p>
                            {order.delivery_fee > 0 && (
                                <p className="mt-1 text-xs text-subtle tabular-nums">
                                    Subtotal {formatRupiah(order.items_total)} +
                                    Antar {formatRupiah(order.delivery_fee)}
                                </p>
                            )}
                        </div>
                    </div>

                    {(order.can_complete ||
                        (order.can_cancel && !order.cancelled_at)) && (
                        <div className="mt-5 flex flex-col gap-4 border-t border-line/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
                            {order.can_complete && (
                                <div className="space-y-1.5">
                                    <Form {...completeOrder.form(order.id)}>
                                        {({ processing }) => (
                                            <Button
                                                type="submit"
                                                disabled={processing}
                                                className="rounded-full bg-[#16A34A] text-white hover:opacity-88"
                                            >
                                                {processing ? (
                                                    <Spinner />
                                                ) : (
                                                    <CheckCircle2
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                )}
                                                {processing
                                                    ? 'Memproses...'
                                                    : 'Pesanan Diterima'}
                                            </Button>
                                        )}
                                    </Form>
                                    <p className="text-xs text-subtle">
                                        Konfirmasi setelah barang kamu terima
                                        untuk menyelesaikan pesanan.
                                    </p>
                                </div>
                            )}

                            {order.can_cancel && !order.cancelled_at && (
                                <div className="space-y-1.5">
                                    <Button
                                        variant="destructive"
                                        className="rounded-full"
                                        onClick={() => setCancelOpen(true)}
                                    >
                                        <XCircle
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                        Batalkan Pesanan
                                    </Button>
                                    <BuyerCancelOrderDialog
                                        order={order}
                                        open={cancelOpen}
                                        onOpenChange={setCancelOpen}
                                    />
                                    <p className="text-xs text-subtle">
                                        Pembatalan berlaku untuk item yang belum
                                        dibayar dan statusnya belum final.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </section>

                <RefundSection refunds={order.refunds} />

                {/* Items Section */}
                <section className="overflow-hidden rounded-[24px] border-0 bg-white">
                    <div className="flex flex-col gap-3 border-b border-line/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <div>
                            <h2 className="font-heading text-[17px] font-extrabold text-ink">
                                Daftar Produk dalam Pesanan
                            </h2>
                            <p className="text-sm text-subtle">
                                Rincian penjual, jumlah, dan status per item.
                            </p>
                        </div>

                        {chatSellers.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                                {chatSellers.map((sellerTarget) => (
                                    <Button
                                        key={sellerTarget.seller_id}
                                        type="button"
                                        variant="pill"
                                        size="sm"
                                        onClick={() =>
                                            openSellerChat(sellerTarget)
                                        }
                                    >
                                        <MessageCircle
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                        Chat{' '}
                                        {chatSellers.length > 1
                                            ? sellerTarget.seller_name
                                            : 'Penjual'}
                                        {sellerTarget.unread_count > 0 && (
                                            <span className="rounded-full bg-brand px-1.5 py-0.5 text-[10px] leading-none font-semibold text-white tabular-nums">
                                                {sellerTarget.unread_count}
                                            </span>
                                        )}
                                    </Button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Mobile & Tablet Cards */}
                    <div className="space-y-3 p-4 lg:hidden">
                        {order.items.map((item) => {
                            const sellerTarget =
                                item.seller_user_id !== null
                                    ? chatSellerMap.get(item.seller_user_id)
                                    : undefined;

                            return (
                                <div
                                    key={item.id}
                                    className="rounded-[16px] border-0 bg-canvas p-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="font-heading font-extrabold text-ink">
                                                {item.product_name}
                                            </p>
                                            {item.variant_name && (
                                                <VariantTag
                                                    name={item.variant_name}
                                                    className="mt-1 bg-white"
                                                />
                                            )}
                                            <BuyerNote
                                                note={item.buyer_note}
                                                className="mt-0.5"
                                            />
                                            {item.is_pre_order && (
                                                <p className="mt-0.5 text-xs font-medium text-[#92400E]">
                                                    Pre-Order{' '}
                                                    {
                                                        item.pre_order_estimate_days
                                                    }{' '}
                                                    hari
                                                    {item.pre_order_deadline &&
                                                        ` · Batas ${formatDateID(item.pre_order_deadline)}`}
                                                </p>
                                            )}
                                            <p className="mt-1 flex items-center gap-1.5 text-xs text-subtle">
                                                <Store
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                {item.seller.name ?? '-'}
                                            </p>
                                        </div>
                                        <WorkspaceStatusBadge
                                            status={item.status.code}
                                            label={item.status.label}
                                        />
                                    </div>

                                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line/50 pt-3 text-xs">
                                        <div>
                                            <p className="text-subtle">Harga</p>
                                            <p className="mt-0.5 font-semibold text-ink tabular-nums">
                                                {formatRupiah(item.price)}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-subtle">
                                                Jumlah
                                            </p>
                                            <p className="mt-0.5 font-semibold text-ink tabular-nums">
                                                {item.quantity}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-subtle">
                                                Subtotal
                                            </p>
                                            <p className="mt-0.5 font-semibold text-ink tabular-nums">
                                                {formatRupiah(item.subtotal)}
                                            </p>
                                        </div>
                                    </div>

                                    {sellerTarget && (
                                        <div className="mt-3 border-t border-line/50 pt-3">
                                            <Button
                                                type="button"
                                                variant="pill"
                                                size="sm"
                                                onClick={() =>
                                                    openSellerChat(sellerTarget)
                                                }
                                                className="w-full"
                                            >
                                                <MessageCircle
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                Chat Penjual
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden bg-canvas lg:block">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Produk</TableHead>
                                    <TableHead>Penjual</TableHead>
                                    <TableHead>Harga</TableHead>
                                    <TableHead>Jumlah</TableHead>
                                    <TableHead>Subtotal</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">
                                        Chat
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {order.items.map((item) => {
                                    const sellerTarget =
                                        item.seller_user_id !== null
                                            ? chatSellerMap.get(
                                                  item.seller_user_id,
                                              )
                                            : undefined;

                                    return (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-semibold text-ink">
                                                <div>
                                                    <p>{item.product_name}</p>
                                                    {item.variant_name && (
                                                        <VariantTag
                                                            name={
                                                                item.variant_name
                                                            }
                                                            className="mt-1"
                                                        />
                                                    )}
                                                    {item.is_pre_order && (
                                                        <p className="mt-0.5 text-xs font-medium text-[#92400E]">
                                                            Pre-Order{' '}
                                                            {
                                                                item.pre_order_estimate_days
                                                            }{' '}
                                                            hari
                                                            {item.pre_order_deadline &&
                                                                ` · Batas ${formatDateID(item.pre_order_deadline)}`}
                                                        </p>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-subtle">
                                                {item.seller.name ?? '-'}
                                            </TableCell>
                                            <TableCell className="tabular-nums">
                                                {formatRupiah(item.price)}
                                            </TableCell>
                                            <TableCell className="tabular-nums">
                                                {item.quantity}
                                            </TableCell>
                                            <TableCell className="font-semibold text-ink tabular-nums">
                                                {formatRupiah(item.subtotal)}
                                            </TableCell>
                                            <TableCell>
                                                <WorkspaceStatusBadge
                                                    status={item.status.code}
                                                    label={item.status.label}
                                                />
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {sellerTarget ? (
                                                    <Button
                                                        type="button"
                                                        variant="pill"
                                                        size="sm"
                                                        onClick={() =>
                                                            openSellerChat(
                                                                sellerTarget,
                                                            )
                                                        }
                                                        className="h-8 text-xs"
                                                    >
                                                        <MessageCircle
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        Chat Penjual
                                                    </Button>
                                                ) : (
                                                    <span className="text-xs text-subtle">
                                                        -
                                                    </span>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </div>

                    {order.cancelled_at && (
                        <div className="border-t border-line/60 p-5 sm:p-6">
                            <div className="flex items-start gap-3 rounded-[16px] bg-[#FEE2E2] p-4">
                                <XCircle
                                    className="mt-0.5 size-5 shrink-0 text-[#B91C1C]"
                                    aria-hidden="true"
                                />
                                <div className="text-sm text-[#B91C1C]">
                                    <p className="font-semibold">
                                        Pesanan Dibatalkan
                                    </p>
                                    <p className="mt-1">
                                        Dibatalkan pada{' '}
                                        {formatDate(order.cancelled_at)}.
                                        {order.cancel_reason && (
                                            <span className="mt-1 block">
                                                <strong>Alasan:</strong>{' '}
                                                {order.cancel_reason}
                                            </span>
                                        )}
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </section>
            </div>

            <OrderChatDialog
                open={chatDialogOpen}
                onOpenChange={setChatDialogOpen}
                target={chatTarget}
            />
        </>
    );
}

BuyerOrdersShow.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: ordersIndex() }],
};
