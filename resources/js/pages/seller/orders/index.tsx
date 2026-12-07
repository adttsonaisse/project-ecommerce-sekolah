import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowUpDown,
    CheckCircle2,
    Eye,
    Search,
    ShoppingCart,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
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
    WorkspaceEmptyState,
    WorkspaceFilterBar,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { cn } from '@/lib/utils';
import {
    index as ordersIndex,
    show as ordersShow,
    updateStatus,
} from '@/routes/seller/orders';

type OrderStatus =
    | 'pending'
    | 'in_production'
    | 'ready'
    | 'packed'
    | 'sent'
    | 'completed'
    | 'cancelled';

type PaymentStatus = 'unpaid' | 'pending_confirmation' | 'paid' | 'rejected';

type SellerOrderItem = {
    id: number;
    source: 'online' | 'offline';
    code?: string;
    detail_url?: string;
    order_id: number | string;
    buyer: { id: number | null; name: string };
    product: { id: number; name: string; slug: string };
    managed_by_up_jurusan: boolean;
    is_pre_order: boolean;
    pre_order_estimate_days: number | null;
    pre_order_deadline: string | null;
    pre_order_min_quantity: number | null;
    pre_order_note: string | null;
    product_name: string;
    price: number;
    quantity: number;
    subtotal: number;
    status: { code: OrderStatus; label: string };
    payment: {
        status: { code: PaymentStatus; label: string };
        method: { code: string; label: string };
        confirmed_at: string | null;
        rejection_reason: string | null;
    };
    created_at: string;
    cancelled_at: string | null;
};

type SellerOrdersProps = {
    orderItems: {
        data: SellerOrderItem[];
        current_page: number;
        last_page: number;
        from: number | null;
        to: number | null;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    filters: { q: string; status: string };
};

const nextStatus: Record<
    Exclude<OrderStatus, 'sent' | 'completed' | 'cancelled'>,
    { code: OrderStatus; action: string }
> = {
    pending: { code: 'packed', action: 'Tandai dikemas' },
    in_production: { code: 'ready', action: 'Tandai siap' },
    ready: { code: 'sent', action: 'Tandai dikirim' },
    packed: { code: 'sent', action: 'Tandai dikirim' },
};

const nextActionFor = (item: SellerOrderItem) => {
    if (
        item.status.code === 'sent' ||
        item.status.code === 'completed' ||
        item.status.code === 'cancelled'
    ) {
        return null;
    }

    if (item.is_pre_order && item.status.code === 'pending') {
        return { code: 'in_production' as const, action: 'Mulai produksi' };
    }

    return (
        nextStatus[
            item.status.code as Exclude<
                OrderStatus,
                'sent' | 'completed' | 'cancelled'
            >
        ] ?? null
    );
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatDate = (value: string) =>
    new Intl.DateTimeFormat('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(new Date(value));

type SortKey = 'amount' | 'time' | 'status';
type SortOrder = 'asc' | 'desc';

export default function SellerOrdersIndex({
    orderItems,
    filters,
}: SellerOrdersProps) {
    const { flash } = usePage().props as {
        flash: { success?: string; error?: string };
    };
    const [q, setQ] = useState(filters.q);
    const [status, setStatus] = useState(filters.status || '');
    const [processingId, setProcessingId] = useState<number>();
    const [paymentProcessingId, setPaymentProcessingId] = useState<number>();
    const [statusError, setStatusError] = useState<string>();
    const [paymentError, setPaymentError] = useState<string>();
    const [isFiltering, setIsFiltering] = useState(false);
    const [sortKey, setSortKey] = useState<SortKey | null>(null);
    const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

    const handleSort = (key: SortKey) => {
        if (sortKey === key) {
            setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortKey(key);
            setSortOrder('asc');
        }
    };

    const sortedData = useMemo(() => {
        if (!sortKey) {
            return orderItems.data;
        }

        const copy = [...orderItems.data];
        copy.sort((a, b) => {
            let aVal: string | number = '';
            let bVal: string | number = '';

            switch (sortKey) {
                case 'amount':
                    aVal = a.subtotal;
                    bVal = b.subtotal;
                    break;
                case 'time':
                    aVal = new Date(a.created_at).getTime();
                    bVal = new Date(b.created_at).getTime();
                    break;
                case 'status':
                    aVal = a.status.label.toLowerCase();
                    bVal = b.status.label.toLowerCase();
                    break;
            }

            if (aVal < bVal) {
                return sortOrder === 'asc' ? -1 : 1;
            }

            if (aVal > bVal) {
                return sortOrder === 'asc' ? 1 : -1;
            }

            return 0;
        });

        return copy;
    }, [orderItems.data, sortKey, sortOrder]);

    const isEmpty = !isFiltering && sortedData.length === 0;

    const submitFilters = (event: React.FormEvent) => {
        event.preventDefault();
        setIsFiltering(true);
        router.get(
            ordersIndex(),
            Object.fromEntries(
                Object.entries({
                    q,
                    status: status === 'all' ? '' : status,
                }).filter(([, value]) => value),
            ),
            {
                preserveState: true,
                replace: true,
                onFinish: () => setIsFiltering(false),
            },
        );
    };

    const resetFilters = () => {
        setQ('');
        setStatus('');
        setIsFiltering(true);
        router.get(ordersIndex().url, undefined, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsFiltering(false),
        });
    };

    const advanceStatus = (item: SellerOrderItem) => {
        if (
            item.source === 'offline' ||
            item.status.code === 'sent' ||
            item.status.code === 'completed'
        ) {
            return;
        }

        const action = nextActionFor(item);

        if (!action) {
            return;
        }

        setStatusError(undefined);
        router.put(
            updateStatus(item.id),
            { status: action.code },
            {
                preserveScroll: true,
                onStart: () => setProcessingId(item.id),
                onFinish: () => setProcessingId(undefined),
                onError: (errors) =>
                    setStatusError((errors as Record<string, string>).status),
            },
        );
    };

    const approvePayment = (item: SellerOrderItem) => {
        if (
            item.source !== 'online' ||
            item.managed_by_up_jurusan ||
            item.payment.status.code === 'paid'
        ) {
            return;
        }

        setPaymentError(undefined);
        router.post(
            `/seller/orders/${item.id}/payment/approve`,
            {},
            {
                preserveScroll: true,
                onStart: () => setPaymentProcessingId(item.id),
                onFinish: () => setPaymentProcessingId(undefined),
                onError: (errors) =>
                    setPaymentError((errors as Record<string, string>).payment),
            },
        );
    };

    return (
        <WorkspacePage>
            <Head title="Pesanan Seller" />

            <WorkspaceHeader
                title="Pesanan"
                description="Proses pemenuhan produk yang dibeli dari toko Anda."
                badge={
                    <WorkspaceStatusBadge
                        tone="info"
                        label={`${orderItems.total} item pesanan`}
                    />
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={statusError || paymentError || flash.error}
            />

            <WorkspaceFilterBar onSubmit={submitFilters}>
                <div className="grid w-full gap-3 sm:grid-cols-[1fr_12rem_auto]">
                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6e6e73]"
                            aria-hidden="true"
                        />
                        <Input
                            id="q"
                            value={q}
                            onChange={(event) => setQ(event.target.value)}
                            placeholder="Nomor order, pembeli, atau produk"
                            aria-label="Cari pesanan"
                            className="pl-9"
                        />
                    </div>
                    <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger
                            aria-label="Filter status pesanan"
                            className="w-full"
                        >
                            <SelectValue placeholder="Pilih status pesanan" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectLabel>Status pesanan</SelectLabel>
                                <SelectItem value="all">
                                    Semua status
                                </SelectItem>
                                <SelectItem value="pending">
                                    Menunggu
                                </SelectItem>
                                <SelectItem value="in_production">
                                    Diproduksi
                                </SelectItem>
                                <SelectItem value="ready">Siap</SelectItem>
                                <SelectItem value="packed">Dikemas</SelectItem>
                                <SelectItem value="sent">Dikirim</SelectItem>
                                <SelectItem value="completed">
                                    Selesai
                                </SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                        <Button type="submit" disabled={isFiltering}>
                            {isFiltering && (
                                <Spinner
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            Terapkan
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={resetFilters}
                        >
                            Reset
                        </Button>
                    </div>
                </div>
            </WorkspaceFilterBar>

            <WorkspaceSection
                title="Daftar Pesanan"
                description={`${orderItems.from ?? 0}-${orderItems.to ?? 0} dari ${orderItems.total} item`}
                noPadding
            >
                <div className="hidden overflow-x-auto bg-white md:block">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="px-5">Order</TableHead>
                                <TableHead className="px-5">Pembeli</TableHead>
                                <TableHead className="px-5">Produk</TableHead>
                                <TableHead className="px-5">Jumlah</TableHead>
                                <TableHead className="px-5">
                                    <button
                                        type="button"
                                        onClick={() => handleSort('amount')}
                                        className="inline-flex items-center gap-1.5 font-semibold text-[#1d1d1f] hover:text-[#0071e3]"
                                    >
                                        Subtotal
                                        <ArrowUpDown
                                            className={cn(
                                                'size-3.5 shrink-0',
                                                sortKey === 'amount'
                                                    ? 'text-[#0071e3]'
                                                    : 'text-[#6e6e73]',
                                            )}
                                        />
                                    </button>
                                </TableHead>
                                <TableHead className="px-5">
                                    Pembayaran
                                </TableHead>
                                <TableHead className="px-5">
                                    <button
                                        type="button"
                                        onClick={() => handleSort('status')}
                                        className="inline-flex items-center gap-1.5 font-semibold text-[#1d1d1f] hover:text-[#0071e3]"
                                    >
                                        Status
                                        <ArrowUpDown
                                            className={cn(
                                                'size-3.5 shrink-0',
                                                sortKey === 'status'
                                                    ? 'text-[#0071e3]'
                                                    : 'text-[#6e6e73]',
                                            )}
                                        />
                                    </button>
                                </TableHead>
                                <TableHead className="px-5">
                                    <button
                                        type="button"
                                        onClick={() => handleSort('time')}
                                        className="inline-flex items-center gap-1.5 font-semibold text-[#1d1d1f] hover:text-[#0071e3]"
                                    >
                                        Waktu
                                        <ArrowUpDown
                                            className={cn(
                                                'size-3.5 shrink-0',
                                                sortKey === 'time'
                                                    ? 'text-[#0071e3]'
                                                    : 'text-[#6e6e73]',
                                            )}
                                        />
                                    </button>
                                </TableHead>
                                <TableHead className="px-5 text-right">
                                    Aksi
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isFiltering ? (
                                Array.from({ length: 5 }).map((_, idx) => (
                                    <TableRow key={`skeleton-${idx}`}>
                                        <TableCell className="px-5" colSpan={9}>
                                            <Skeleton className="h-6 w-full rounded" />
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : isEmpty ? (
                                <TableRow>
                                    <TableCell colSpan={9} className="p-0">
                                        <WorkspaceEmptyState
                                            icon={
                                                <ShoppingCart className="size-5" />
                                            }
                                            title="Tidak ada pesanan"
                                            description="Belum ada pesanan yang sesuai filter."
                                            action={{
                                                label: 'Reset Filter',
                                                href: ordersIndex().url,
                                            }}
                                        />
                                    </TableCell>
                                </TableRow>
                            ) : (
                                sortedData.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell className="px-5 font-semibold text-[#1d1d1f]">
                                            <div className="space-y-1">
                                                <p className="font-mono text-sm">
                                                    {item.code ??
                                                        `#${item.order_id}`}
                                                </p>
                                                {item.source === 'offline' && (
                                                    <WorkspaceStatusBadge
                                                        tone="success"
                                                        label="Offline/POS"
                                                    />
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-5 text-[#1d1d1f]">
                                            {item.buyer.name}
                                        </TableCell>
                                        <TableCell className="min-w-48 px-5">
                                            <p className="font-medium text-[#1d1d1f]">
                                                {item.product_name}
                                            </p>
                                            {item.is_pre_order && (
                                                <p className="mt-0.5 text-xs font-medium text-[#9a5500]">
                                                    PO{' '}
                                                    {
                                                        item.pre_order_estimate_days
                                                    }{' '}
                                                    hari
                                                    {item.pre_order_deadline &&
                                                        ` / Deadline ${item.pre_order_deadline}`}
                                                </p>
                                            )}
                                        </TableCell>
                                        <TableCell className="px-5 text-[#1d1d1f] tabular-nums">
                                            {item.quantity}
                                        </TableCell>
                                        <TableCell className="px-5 font-semibold text-[#1d1d1f] tabular-nums">
                                            {formatRupiah(item.subtotal)}
                                        </TableCell>
                                        <TableCell className="px-5">
                                            <div className="space-y-1">
                                                <WorkspaceStatusBadge
                                                    status={
                                                        item.payment.status.code
                                                    }
                                                    label={
                                                        item.payment.status
                                                            .label
                                                    }
                                                />
                                                <p className="text-xs text-[#6e6e73]">
                                                    {item.payment.method.label}
                                                </p>
                                            </div>
                                        </TableCell>
                                        <TableCell className="px-5">
                                            <WorkspaceStatusBadge
                                                status={item.status.code}
                                                label={item.status.label}
                                            />
                                        </TableCell>
                                        <TableCell className="min-w-36 px-5 text-xs text-[#6e6e73]">
                                            <time dateTime={item.created_at}>
                                                {formatDate(item.created_at)}
                                            </time>
                                        </TableCell>
                                        <TableCell className="px-5">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    size="sm"
                                                    className="min-h-11 sm:min-h-9"
                                                    aria-label={`Detail ${item.code ?? item.order_id}`}
                                                >
                                                    <Link
                                                        href={
                                                            item.source ===
                                                            'online'
                                                                ? ordersShow(
                                                                      item.id,
                                                                  )
                                                                : (item.detail_url ??
                                                                  '#')
                                                        }
                                                    >
                                                        <Eye className="size-3.5" />
                                                        Detail
                                                    </Link>
                                                </Button>
                                                {item.source === 'online' &&
                                                    !item.managed_by_up_jurusan &&
                                                    item.payment.status.code !==
                                                        'paid' &&
                                                    item.status.code !==
                                                        'cancelled' &&
                                                    item.status.code !==
                                                        'completed' && (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            className="min-h-11 border-[#34c759]/30 text-[#1b7432] hover:bg-[#34c759]/10 sm:min-h-9"
                                                            disabled={
                                                                paymentProcessingId ===
                                                                item.id
                                                            }
                                                            onClick={() =>
                                                                approvePayment(
                                                                    item,
                                                                )
                                                            }
                                                            aria-label={`Tandai lunas ${item.code ?? item.order_id}`}
                                                        >
                                                            {paymentProcessingId ===
                                                            item.id ? (
                                                                <Spinner className="size-3.5" />
                                                            ) : (
                                                                <CheckCircle2 className="size-3.5" />
                                                            )}
                                                            {paymentProcessingId ===
                                                            item.id
                                                                ? 'Memproses...'
                                                                : 'Tandai lunas'}
                                                        </Button>
                                                    )}
                                                {item.managed_by_up_jurusan ? (
                                                    <WorkspaceStatusBadge
                                                        tone="neutral"
                                                        label="Dikelola UP"
                                                    />
                                                ) : nextActionFor(item) ? (
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        className="min-h-11 sm:min-h-9"
                                                        disabled={
                                                            processingId ===
                                                            item.id
                                                        }
                                                        onClick={() =>
                                                            advanceStatus(item)
                                                        }
                                                        aria-label={`${nextActionFor(item)?.action} ${item.code ?? item.order_id}`}
                                                    >
                                                        {processingId ===
                                                            item.id && (
                                                            <Spinner className="size-3.5" />
                                                        )}
                                                        {processingId ===
                                                        item.id
                                                            ? 'Memproses...'
                                                            : nextActionFor(
                                                                  item,
                                                              )?.action}
                                                    </Button>
                                                ) : null}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                <div className="divide-y divide-[#d2d2d7]/60 bg-white md:hidden">
                    {isFiltering ? (
                        <div className="space-y-3 p-4">
                            {Array.from({ length: 3 }).map((_, idx) => (
                                <Skeleton
                                    key={`ms-${idx}`}
                                    className="h-28 w-full rounded-[8px]"
                                />
                            ))}
                        </div>
                    ) : isEmpty ? (
                        <WorkspaceEmptyState
                            icon={<ShoppingCart className="size-5" />}
                            title="Tidak ada pesanan"
                            description="Belum ada pesanan yang sesuai filter."
                            action={{
                                label: 'Reset Filter',
                                href: ordersIndex().url,
                            }}
                        />
                    ) : (
                        sortedData.map((item) => (
                            <div
                                key={`mobile-${item.id}`}
                                className="space-y-3 p-4"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate font-mono text-xs font-semibold text-[#6e6e73]">
                                            {item.code ?? `#${item.order_id}`}
                                        </p>
                                        <p className="truncate text-sm font-semibold text-[#1d1d1f]">
                                            {item.product_name}
                                        </p>
                                        <p className="mt-0.5 truncate text-xs text-[#6e6e73]">
                                            {item.buyer.name}
                                        </p>
                                    </div>
                                    <WorkspaceStatusBadge
                                        status={item.status.code}
                                        label={item.status.label}
                                    />
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                    <span className="text-xs text-[#6e6e73]">
                                        Qty {item.quantity}
                                    </span>
                                    <span className="font-semibold text-[#1d1d1f] tabular-nums">
                                        {formatRupiah(item.subtotal)}
                                    </span>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <WorkspaceStatusBadge
                                        status={item.payment.status.code}
                                        label={item.payment.status.label}
                                    />
                                    <span className="text-xs text-[#6e6e73]">
                                        {item.payment.method.label} /{' '}
                                        {formatDate(item.created_at)}
                                    </span>
                                </div>

                                <div className="flex flex-col gap-2">
                                    <div className="flex gap-2">
                                        <Button
                                            asChild
                                            variant="outline"
                                            className="min-h-11 flex-1"
                                        >
                                            <Link
                                                href={
                                                    item.source === 'online'
                                                        ? ordersShow(item.id)
                                                        : (item.detail_url ??
                                                          '#')
                                                }
                                            >
                                                <Eye className="size-4" />
                                                Detail
                                            </Link>
                                        </Button>
                                        {item.source === 'online' &&
                                            !item.managed_by_up_jurusan &&
                                            item.payment.status.code !==
                                                'paid' &&
                                            item.status.code !== 'cancelled' &&
                                            item.status.code !==
                                                'completed' && (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    className="min-h-11 flex-1 border-[#34c759]/30 text-[#1b7432] hover:bg-[#34c759]/10"
                                                    disabled={
                                                        paymentProcessingId ===
                                                        item.id
                                                    }
                                                    onClick={() =>
                                                        approvePayment(item)
                                                    }
                                                >
                                                    <CheckCircle2 className="size-4" />
                                                    {paymentProcessingId ===
                                                    item.id
                                                        ? 'Memproses...'
                                                        : 'Tandai lunas'}
                                                </Button>
                                            )}
                                    </div>
                                    {item.managed_by_up_jurusan ? (
                                        <WorkspaceStatusBadge
                                            tone="neutral"
                                            label="Dikelola UP Jurusan"
                                            className="w-fit"
                                        />
                                    ) : nextActionFor(item) ? (
                                        <Button
                                            type="button"
                                            className="min-h-11 w-full"
                                            disabled={processingId === item.id}
                                            onClick={() => advanceStatus(item)}
                                        >
                                            {processingId === item.id && (
                                                <Spinner className="size-4" />
                                            )}
                                            {processingId === item.id
                                                ? 'Memproses...'
                                                : nextActionFor(item)?.action}
                                        </Button>
                                    ) : null}
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {orderItems.last_page > 1 && (
                    <WorkspacePagination
                        prevUrl={orderItems.prev_page_url}
                        nextUrl={orderItems.next_page_url}
                        currentPage={orderItems.current_page}
                        lastPage={orderItems.last_page}
                        from={orderItems.from}
                        to={orderItems.to}
                        total={orderItems.total}
                        itemLabel="pesanan"
                    />
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

SellerOrdersIndex.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: ordersIndex() }],
};
