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
import { OrderChatDialog } from '@/components/chat/order-chat-dialog';
import type { OrderChatDialogTarget } from '@/components/chat/order-chat-dialog';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import {
    WorkspaceFlashBanner,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { formatDateID } from '@/lib/pre-order';
import { safeMediaUrl } from '@/lib/url';
import {
    cancel as cancelOrder,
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

    const getCancelStatusMessage = () => {
        if (order.items.every((item) => item.payment.status.code === 'paid')) {
            return 'Semua item sudah dibayar dan tidak dapat dibatalkan.';
        }

        if (order.cancellable_items.length === 0) {
            return 'Tidak ada item yang dapat dibatalkan karena status sudah final.';
        }

        return `Pesanan ini dapat membatalkan ${order.cancellable_items.length} item berikut:`;
    };

    return (
        <>
            <Head title={`Pesanan ${order.code}`} />

            <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                <header className="flex flex-col justify-between gap-4 border-b border-[#E6E2D8] pb-5 sm:flex-row sm:items-end">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="font-heading text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                                Detail Pesanan {order.code}
                            </h1>
                            <WorkspaceStatusBadge
                                status={order.status.code}
                                label={order.status.label}
                            />
                        </div>
                        <p className="text-sm text-[#4B5563]">
                            Dibuat pada {formatDate(order.created_at)}.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {singleChatSeller && (
                            <Button
                                type="button"
                                onClick={() => openSellerChat(singleChatSeller)}
                                className="bg-[#0059B8] text-white hover:bg-[#004999]"
                            >
                                <MessageCircle
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Chat Penjual
                                {singleChatSeller.unread_count > 0 && (
                                    <span className="rounded-full bg-white px-1.5 py-0.5 text-[11px] leading-none font-bold text-[#004999] tabular-nums">
                                        {singleChatSeller.unread_count}
                                    </span>
                                )}
                            </Button>
                        )}
                        <Button
                            asChild
                            variant="outline"
                            className="w-fit border-[#E6E2D8]"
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
                <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 sm:p-6">
                    <h2 className="font-heading text-base font-bold text-[#111827]">
                        Ringkasan Pesanan
                    </h2>

                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="rounded-xl bg-[#FAF9F6] p-4">
                            <p className="text-xs font-semibold text-[#57534E]">
                                Status Pesanan
                            </p>
                            <div className="mt-2">
                                <WorkspaceStatusBadge
                                    status={order.status.code}
                                    label={order.status.label}
                                />
                            </div>
                        </div>

                        <div className="rounded-xl bg-[#FAF9F6] p-4">
                            <p className="text-xs font-semibold text-[#57534E]">
                                Jumlah Produk
                            </p>
                            <p className="mt-1.5 font-heading text-xl font-bold text-[#111827] tabular-nums">
                                {order.items.length} item
                            </p>
                        </div>

                        <div className="rounded-xl bg-[#FAF9F6] p-4">
                            <p className="text-xs font-semibold text-[#57534E]">
                                Pembayaran
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                <WorkspaceStatusBadge
                                    status={order.payment.status.code}
                                    label={order.payment.status.label}
                                />
                                <span className="text-xs font-medium text-[#57534E]">
                                    {order.payment.method.label}
                                </span>
                            </div>
                            {proofUrl && (
                                <a
                                    href={proofUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-[#0059B8] hover:underline sm:min-h-8"
                                >
                                    <ExternalLink
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Lihat Bukti Pembayaran
                                </a>
                            )}
                            {order.payment.rejection_reason && (
                                <p className="mt-2 rounded-lg border border-[#FECACA] bg-[#FEE2E2]/60 px-2.5 py-1.5 text-xs text-[#991B1B]">
                                    {order.payment.rejection_reason}
                                </p>
                            )}
                        </div>

                        <div className="rounded-xl bg-[#FAF9F6] p-4">
                            <p className="text-xs font-semibold text-[#57534E]">
                                Total Pembayaran
                            </p>
                            <p className="mt-1.5 font-heading text-xl font-bold text-[#111827] tabular-nums">
                                {formatRupiah(order.total_price)}
                            </p>
                            {order.delivery_fee > 0 && (
                                <p className="mt-1 text-xs text-[#57534E] tabular-nums">
                                    Subtotal {formatRupiah(order.items_total)} +
                                    Antar {formatRupiah(order.delivery_fee)}
                                </p>
                            )}
                        </div>
                    </div>

                    {(order.can_complete ||
                        (order.can_cancel && !order.cancelled_at)) && (
                        <div className="mt-5 flex flex-col gap-4 border-t border-[#F3F1EC] pt-5 sm:flex-row sm:items-center sm:justify-between">
                            {order.can_complete && (
                                <div className="space-y-1.5">
                                    <Form {...completeOrder.form(order.id)}>
                                        {({ processing }) => (
                                            <Button
                                                type="submit"
                                                disabled={processing}
                                                className="bg-[#166534] text-white hover:bg-[#14532D]"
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
                                    <p className="text-xs text-[#57534E]">
                                        Konfirmasi setelah barang kamu terima
                                        untuk menyelesaikan pesanan.
                                    </p>
                                </div>
                            )}

                            {order.can_cancel && !order.cancelled_at && (
                                <div className="space-y-1.5">
                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <Button variant="destructive">
                                                <XCircle
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                                Batalkan Pesanan
                                            </Button>
                                        </DialogTrigger>

                                        <DialogContent className="rounded-2xl sm:max-w-md">
                                            <DialogHeader>
                                                <DialogTitle>
                                                    Batalkan Pesanan
                                                </DialogTitle>
                                                <DialogDescription>
                                                    {getCancelStatusMessage()}
                                                </DialogDescription>
                                            </DialogHeader>

                                            <Form
                                                {...cancelOrder.form(order.id)}
                                                disableWhileProcessing
                                                className="space-y-4"
                                            >
                                                {({ processing, errors }) => (
                                                    <>
                                                        <div className="space-y-2">
                                                            <Label htmlFor="cancel_reason">
                                                                Alasan
                                                                Pembatalan
                                                            </Label>
                                                            <Textarea
                                                                id="cancel_reason"
                                                                name="cancel_reason"
                                                                placeholder="Contoh: salah pilih varian atau berubah rencana..."
                                                                required
                                                                minLength={10}
                                                                maxLength={1000}
                                                                rows={4}
                                                            />
                                                            <InputError
                                                                message={
                                                                    errors.cancel_reason
                                                                }
                                                            />
                                                            <p className="text-xs text-[#57534E]">
                                                                Minimal 10
                                                                karakter.
                                                            </p>

                                                            {order
                                                                .cancellable_items
                                                                .length > 0 && (
                                                                <div className="mt-2 rounded-xl border border-[#E6E2D8] bg-[#FAF9F6] p-3">
                                                                    <p className="mb-1.5 text-xs font-semibold text-[#111827]">
                                                                        Item
                                                                        yang
                                                                        dibatalkan:
                                                                    </p>
                                                                    <ul className="space-y-1 text-xs text-[#4B5563]">
                                                                        {order.cancellable_items.map(
                                                                            (
                                                                                item,
                                                                            ) => (
                                                                                <li
                                                                                    key={
                                                                                        item.id
                                                                                    }
                                                                                >
                                                                                    {
                                                                                        item.name
                                                                                    }{' '}
                                                                                    (x
                                                                                    {
                                                                                        item.quantity
                                                                                    }

                                                                                    )
                                                                                </li>
                                                                            ),
                                                                        )}
                                                                    </ul>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <DialogFooter>
                                                            <DialogClose
                                                                asChild
                                                            >
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                >
                                                                    Tutup
                                                                </Button>
                                                            </DialogClose>
                                                            <Button
                                                                type="submit"
                                                                variant="destructive"
                                                                disabled={
                                                                    processing
                                                                }
                                                            >
                                                                {processing && (
                                                                    <Spinner />
                                                                )}
                                                                Konfirmasi
                                                                Pembatalan
                                                            </Button>
                                                        </DialogFooter>
                                                    </>
                                                )}
                                            </Form>
                                        </DialogContent>
                                    </Dialog>
                                    <p className="text-xs text-[#57534E]">
                                        Pembatalan berlaku untuk item yang belum
                                        dibayar dan statusnya belum final.
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </section>

                {/* Items Section */}
                <section className="overflow-hidden rounded-2xl border border-[#E6E2D8] bg-white">
                    <div className="flex flex-col gap-3 border-b border-[#F3F1EC] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                        <div>
                            <h2 className="font-heading text-base font-bold text-[#111827]">
                                Daftar Produk dalam Pesanan
                            </h2>
                            <p className="text-sm text-[#57534E]">
                                Rincian penjual, jumlah, dan status per item.
                            </p>
                        </div>

                        {chatSellers.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                                {chatSellers.map((sellerTarget) => (
                                    <Button
                                        key={sellerTarget.seller_id}
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            openSellerChat(sellerTarget)
                                        }
                                        className="border-[#BCE0FF] bg-[#EDF4FC] text-[#004999] hover:bg-[#DCEBFA]"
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
                                            <span className="rounded-full bg-[#0059B8] px-1.5 py-0.5 text-[10px] leading-none font-bold text-white tabular-nums">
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
                                    className="rounded-xl border border-[#E6E2D8] bg-[#FAF9F6] p-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="font-heading font-bold text-[#111827]">
                                                {item.product_name}
                                            </p>
                                            {item.is_pre_order && (
                                                <p className="mt-0.5 text-xs font-semibold text-[#92400E]">
                                                    Pre-Order{' '}
                                                    {
                                                        item.pre_order_estimate_days
                                                    }{' '}
                                                    hari
                                                    {item.pre_order_deadline &&
                                                        ` · Batas ${formatDateID(item.pre_order_deadline)}`}
                                                </p>
                                            )}
                                            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#57534E]">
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

                                    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#E6E2D8] pt-3 text-xs">
                                        <div>
                                            <p className="text-[#57534E]">
                                                Harga
                                            </p>
                                            <p className="mt-0.5 font-semibold text-[#111827] tabular-nums">
                                                {formatRupiah(item.price)}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[#57534E]">
                                                Jumlah
                                            </p>
                                            <p className="mt-0.5 font-semibold text-[#111827] tabular-nums">
                                                {item.quantity}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-[#57534E]">
                                                Subtotal
                                            </p>
                                            <p className="mt-0.5 font-bold text-[#111827] tabular-nums">
                                                {formatRupiah(item.subtotal)}
                                            </p>
                                        </div>
                                    </div>

                                    {sellerTarget && (
                                        <div className="mt-3 border-t border-[#E6E2D8] pt-3">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    openSellerChat(sellerTarget)
                                                }
                                                className="w-full border-[#BCE0FF] bg-white text-[#004999] hover:bg-[#EDF4FC]"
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
                    <div className="hidden lg:block">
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
                                            <TableCell className="font-semibold text-[#111827]">
                                                <div>
                                                    <p>{item.product_name}</p>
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
                                            <TableCell className="text-[#4B5563]">
                                                {item.seller.name ?? '-'}
                                            </TableCell>
                                            <TableCell className="tabular-nums">
                                                {formatRupiah(item.price)}
                                            </TableCell>
                                            <TableCell className="tabular-nums">
                                                {item.quantity}
                                            </TableCell>
                                            <TableCell className="font-bold text-[#111827] tabular-nums">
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
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            openSellerChat(
                                                                sellerTarget,
                                                            )
                                                        }
                                                        className="h-8 border-[#BCE0FF] bg-[#EDF4FC] text-xs text-[#004999] hover:bg-[#DCEBFA]"
                                                    >
                                                        <MessageCircle
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        Chat Penjual
                                                    </Button>
                                                ) : (
                                                    <span className="text-xs text-[#6B7280]">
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
                        <div className="border-t border-[#F3F1EC] p-5 sm:p-6">
                            <div className="flex items-start gap-3 rounded-xl border border-[#FECACA] bg-[#FEE2E2]/60 p-4">
                                <XCircle
                                    className="mt-0.5 size-5 shrink-0 text-[#991B1B]"
                                    aria-hidden="true"
                                />
                                <div className="text-sm text-[#991B1B]">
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
