import { Head, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    ClipboardList,
    Loader2,
    Package,
    Search,
    Wallet,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    WorkspaceEmptyState,
    WorkspaceFilterBar,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspaceHeaderLinkButton,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatCard,
    WorkspaceStatGrid,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { cn } from '@/lib/utils';

type OrderStatus = 'pending' | 'packed' | 'sent' | 'completed' | 'cancelled';
type PaymentStatus = 'unpaid' | 'pending_confirmation' | 'paid' | 'rejected';

type PicketOrderItem = {
    id: number;
    code: string;
    order_id: number;
    buyer_name: string;
    seller_name: string;
    product_name: string;
    quantity: number;
    subtotal: number;
    status: { code: OrderStatus; label: string };
    payment: {
        status: { code: PaymentStatus; label: string };
        method: { code: string; label: string };
        confirmed_at: string | null;
        rejection_reason: string | null;
    };
    cancelled_at?: string | null;
};

type Props = {
    daily_report: {
        date: string;
        total_sold: number;
        total_revenue: number;
    };
    order_items: PicketOrderItem[];
};

const nextStatus: Record<
    Exclude<OrderStatus, 'sent' | 'completed' | 'cancelled'>,
    { code: OrderStatus; action: string }
> = {
    pending: { code: 'packed', action: 'Tandai dikemas' },
    packed: { code: 'sent', action: 'Tandai dikirim' },
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const statusFilters = [
    { value: 'all', label: 'Semua' },
    { value: 'pending', label: 'Menunggu' },
    { value: 'packed', label: 'Dikemas' },
    { value: 'sent', label: 'Dikirim' },
    { value: 'completed', label: 'Selesai' },
    { value: 'cancelled', label: 'Batal' },
] as const;

export default function PicketOrders({ daily_report, order_items }: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const [processingId, setProcessingId] = useState<number>();
    const [paymentProcessingId, setPaymentProcessingId] = useState<number>();
    const [statusError, setStatusError] = useState<string>();
    const [paymentError, setPaymentError] = useState<string>();
    const [q, setQ] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('all');

    const filtered = useMemo(() => {
        const keyword = q.trim().toLowerCase();

        return order_items.filter((item) => {
            const matchStatus =
                statusFilter === 'all' || item.status.code === statusFilter;
            const matchSearch =
                !keyword ||
                item.code.toLowerCase().includes(keyword) ||
                item.product_name.toLowerCase().includes(keyword) ||
                item.buyer_name.toLowerCase().includes(keyword) ||
                item.seller_name.toLowerCase().includes(keyword);

            return matchStatus && matchSearch;
        });
    }, [order_items, q, statusFilter]);

    const counts = useMemo(() => {
        const c: Record<string, number> = { all: order_items.length };
        order_items.forEach((i) => {
            c[i.status.code] = (c[i.status.code] ?? 0) + 1;
        });

        return c;
    }, [order_items]);

    const advanceStatus = (item: PicketOrderItem) => {
        if (
            item.status.code === 'sent' ||
            item.status.code === 'completed' ||
            item.status.code === 'cancelled'
        ) {
            return;
        }

        setStatusError(undefined);
        router.put(
            `/picket/orders/${item.id}/status`,
            { status: nextStatus[item.status.code].code },
            {
                preserveScroll: true,
                onStart: () => setProcessingId(item.id),
                onFinish: () => setProcessingId(undefined),
                onError: (errors) => setStatusError(errors.status),
            },
        );
    };

    const approvePayment = (item: PicketOrderItem) => {
        if (item.payment.status.code === 'paid') {
            return;
        }

        setPaymentError(undefined);
        router.post(
            `/picket/orders/${item.id}/payment/approve`,
            {},
            {
                preserveScroll: true,
                onStart: () => setPaymentProcessingId(item.id),
                onFinish: () => setPaymentProcessingId(undefined),
                onError: (errors) => setPaymentError(errors.payment),
            },
        );
    };

    return (
        <WorkspacePage>
            <Head title="Pesanan Titipan UP" />

            <WorkspaceHeader
                title="Pesanan Titipan UP"
                description="Kelola status pengiriman dan verifikasi pelunasan tunai untuk produk titipan UP."
                badge={
                    <WorkspaceStatusBadge
                        tone="info"
                        label={daily_report.date}
                    />
                }
                actions={
                    <WorkspaceHeaderLinkButton
                        href="/picket/pos"
                        variant="outline"
                    >
                        <ArrowLeft className="size-4" />
                        Kembali ke POS
                    </WorkspaceHeaderLinkButton>
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={flash.error || statusError || paymentError}
            />

            <WorkspaceStatGrid columns={2}>
                <WorkspaceStatCard
                    label="Total Item POS Hari Ini"
                    value={daily_report.total_sold}
                    hint="Produk keluar melalui POS"
                    icon={<Package className="size-4" />}
                    tone="primary"
                />
                <WorkspaceStatCard
                    label="Total Omzet POS Hari Ini"
                    value={formatRupiah(daily_report.total_revenue)}
                    hint="Gross transaksi tunai UP"
                    icon={<Wallet className="size-4" />}
                    tone="success"
                />
            </WorkspaceStatGrid>

            <WorkspaceFilterBar>
                <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap gap-1.5">
                        {statusFilters.map((f) => {
                            const active = statusFilter === f.value;

                            return (
                                <button
                                    key={f.value}
                                    type="button"
                                    onClick={() => setStatusFilter(f.value)}
                                    className={cn(
                                        'inline-flex min-h-11 items-center gap-1.5 rounded-[980px] px-3.5 text-xs font-semibold transition-colors sm:min-h-9',
                                        active
                                            ? 'bg-[#0071e3] text-white'
                                            : 'bg-white text-[#1d1d1f] hover:bg-[#e8e8ed]',
                                    )}
                                    aria-pressed={active}
                                >
                                    <span>{f.label}</span>
                                    <Badge
                                        variant="secondary"
                                        className={cn(
                                            'rounded-full px-1.5 py-0 text-[11px] tabular-nums',
                                            active
                                                ? 'bg-white/20 text-white'
                                                : 'bg-[#f5f5f7] text-[#6e6e73]',
                                        )}
                                    >
                                        {counts[f.value] ?? 0}
                                    </Badge>
                                </button>
                            );
                        })}
                    </div>

                    <div className="relative w-full lg:max-w-xs">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6e6e73]" />
                        <Input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Cari kode, produk, pembeli, seller..."
                            className="pr-10 pl-9"
                            aria-label="Cari order titipan"
                        />
                        {q && (
                            <button
                                type="button"
                                onClick={() => setQ('')}
                                className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-[6px] text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                                aria-label="Hapus pencarian"
                            >
                                <X className="size-4" />
                            </button>
                        )}
                    </div>
                </div>
            </WorkspaceFilterBar>

            <WorkspaceSection
                title="Daftar Pesanan"
                description={`Menampilkan ${filtered.length} dari ${order_items.length} item pesanan titipan.`}
                noPadding
            >
                {order_items.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<ClipboardList className="size-5" />}
                        title="Belum ada pesanan titipan UP"
                        description="Pesanan muncul setelah pembeli checkout produk yang dititipkan ke UP Jurusan Anda."
                    />
                ) : filtered.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<Search className="size-5" />}
                        title="Tidak ada hasil"
                        description={`Tidak ada pesanan dengan status "${statusFilters.find((f) => f.value === statusFilter)?.label}" dan kata kunci "${q}".`}
                        action={{
                            label: 'Reset Filter',
                            onClick: () => {
                                setQ('');
                                setStatusFilter('all');
                            },
                        }}
                    />
                ) : (
                    <>
                        <div className="hidden bg-white md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            Transaksi
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Produk
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Pembeli
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Qty
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Subtotal
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Status
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Pembayaran
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filtered.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="px-5 font-mono font-semibold text-[#1d1d1f]">
                                                {item.code}
                                            </TableCell>
                                            <TableCell className="min-w-52 px-5 whitespace-normal">
                                                <p className="font-semibold text-[#1d1d1f]">
                                                    {item.product_name}
                                                </p>
                                                <p className="text-xs text-[#6e6e73]">
                                                    Seller {item.seller_name}
                                                </p>
                                            </TableCell>
                                            <TableCell className="px-5 text-sm text-[#1d1d1f]">
                                                {item.buyer_name}
                                            </TableCell>
                                            <TableCell className="px-5 text-right text-sm text-[#1d1d1f] tabular-nums">
                                                {item.quantity} item
                                            </TableCell>
                                            <TableCell className="px-5 text-right font-semibold text-[#1d1d1f] tabular-nums">
                                                {formatRupiah(item.subtotal)}
                                            </TableCell>
                                            <TableCell className="px-5">
                                                <WorkspaceStatusBadge
                                                    status={item.status.code}
                                                    label={item.status.label}
                                                />
                                            </TableCell>
                                            <TableCell className="px-5">
                                                <div className="space-y-1">
                                                    <WorkspaceStatusBadge
                                                        status={
                                                            item.payment.status
                                                                .code
                                                        }
                                                        label={
                                                            item.payment.status
                                                                .label
                                                        }
                                                    />
                                                    <p className="text-xs text-[#6e6e73]">
                                                        {
                                                            item.payment.method
                                                                .label
                                                        }
                                                    </p>
                                                </div>
                                            </TableCell>
                                            <TableCell className="px-5 text-right">
                                                <div className="flex justify-end gap-2">
                                                    {item.payment.status
                                                        .code !== 'paid' &&
                                                        item.status.code !==
                                                            'cancelled' &&
                                                        item.status.code !==
                                                            'completed' && (
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                disabled={
                                                                    paymentProcessingId ===
                                                                    item.id
                                                                }
                                                                onClick={() =>
                                                                    approvePayment(
                                                                        item,
                                                                    )
                                                                }
                                                                className="border-[#34c759]/30 bg-white text-[#1b7432] hover:bg-[#34c759]/10"
                                                            >
                                                                {paymentProcessingId ===
                                                                item.id ? (
                                                                    <Loader2 className="size-3.5 animate-spin" />
                                                                ) : (
                                                                    <CheckCircle2 className="size-3.5" />
                                                                )}
                                                                {paymentProcessingId ===
                                                                item.id
                                                                    ? 'Memproses...'
                                                                    : 'Tandai lunas'}
                                                            </Button>
                                                        )}
                                                    {item.status.code ===
                                                        'pending' ||
                                                    item.status.code ===
                                                        'packed' ? (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            disabled={
                                                                processingId ===
                                                                item.id
                                                            }
                                                            onClick={() =>
                                                                advanceStatus(
                                                                    item,
                                                                )
                                                            }
                                                        >
                                                            {processingId ===
                                                                item.id && (
                                                                <Loader2 className="size-3.5 animate-spin" />
                                                            )}
                                                            {processingId ===
                                                            item.id
                                                                ? 'Memproses...'
                                                                : nextStatus[
                                                                      item
                                                                          .status
                                                                          .code
                                                                  ].action}
                                                        </Button>
                                                    ) : (
                                                        <WorkspaceStatusBadge
                                                            status={
                                                                item.status.code
                                                            }
                                                            label={
                                                                item.status
                                                                    .code ===
                                                                'completed'
                                                                    ? 'Selesai'
                                                                    : item
                                                                            .status
                                                                            .code ===
                                                                        'cancelled'
                                                                      ? 'Batal'
                                                                      : 'Menunggu pembeli'
                                                            }
                                                        />
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="divide-y divide-[#d2d2d7]/60 bg-white md:hidden">
                            {filtered.map((item) => (
                                <div key={item.id} className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate font-mono text-xs font-semibold text-[#6e6e73]">
                                                {item.code}
                                            </p>
                                            <p className="truncate text-sm font-semibold text-[#1d1d1f]">
                                                {item.product_name}
                                            </p>
                                            <p className="truncate text-xs text-[#6e6e73]">
                                                Seller {item.seller_name} /{' '}
                                                {item.buyer_name}
                                            </p>
                                        </div>
                                        <WorkspaceStatusBadge
                                            status={item.status.code}
                                            label={item.status.label}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between rounded-[8px] bg-[#f5f5f7] px-3 py-2 text-sm">
                                        <span className="text-[#6e6e73] tabular-nums">
                                            {item.quantity} item
                                        </span>
                                        <span className="font-semibold text-[#1d1d1f] tabular-nums">
                                            {formatRupiah(item.subtotal)}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                        <WorkspaceStatusBadge
                                            status={item.payment.status.code}
                                            label={item.payment.status.label}
                                        />
                                        <span className="text-xs text-[#6e6e73]">
                                            {item.payment.method.label}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        {item.payment.status.code !== 'paid' &&
                                            item.status.code !== 'cancelled' &&
                                            item.status.code !==
                                                'completed' && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    disabled={
                                                        paymentProcessingId ===
                                                        item.id
                                                    }
                                                    onClick={() =>
                                                        approvePayment(item)
                                                    }
                                                    className="min-h-11 border-[#34c759]/30 text-[#1b7432] hover:bg-[#34c759]/10"
                                                >
                                                    <CheckCircle2 className="size-4" />
                                                    {paymentProcessingId ===
                                                    item.id
                                                        ? '...'
                                                        : 'Tandai lunas'}
                                                </Button>
                                            )}
                                        {item.status.code === 'pending' ||
                                        item.status.code === 'packed' ? (
                                            <Button
                                                type="button"
                                                disabled={
                                                    processingId === item.id
                                                }
                                                onClick={() =>
                                                    advanceStatus(item)
                                                }
                                                className={cn(
                                                    'min-h-11 font-semibold',
                                                    item.payment.status.code ===
                                                        'paid' && 'col-span-2',
                                                )}
                                            >
                                                {processingId === item.id && (
                                                    <Loader2 className="size-4 animate-spin" />
                                                )}
                                                {processingId === item.id
                                                    ? '...'
                                                    : nextStatus[
                                                          item.status.code
                                                      ].action}
                                            </Button>
                                        ) : (
                                            <div className="col-span-2 grid min-h-11 place-items-center rounded-[8px] bg-[#f5f5f7] px-3 text-xs font-semibold text-[#1d1d1f]">
                                                {item.status.code ===
                                                'completed'
                                                    ? 'Selesai'
                                                    : item.status.code ===
                                                        'cancelled'
                                                      ? 'Batal'
                                                      : 'Menunggu pembeli'}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

PicketOrders.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: '/picket/orders' }],
};
