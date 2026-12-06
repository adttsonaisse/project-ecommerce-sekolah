import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    ChevronRight,
    Package,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    WorkspaceEmptyState,
    WorkspacePagination,
    WorkspaceStatusBadge
    
} from '@/components/workspace';
import type {PaginationLinkItem} from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import { index as ordersIndex, show as orderShow } from '@/routes/orders';

const formatDate = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              dateStyle: 'medium',
              timeStyle: 'short',
          }).format(new Date(value))
        : '-';

type BuyerOrder = {
    id: number;
    code: string;
    status: { code: string; label: string };
    payment: {
        status: { code: string; label: string };
        method: { code: string; label: string };
        proof_url: string | null;
        confirmed_at: string | null;
        rejection_reason: string | null;
    };
    total_price: number;
    items_count: number;
    items: {
        id: number;
        product_name: string;
        quantity: number;
        subtotal: number;
        is_pre_order: boolean;
        pre_order_estimate_days: number | null;
        pre_order_deadline: string | null;
        pre_order_min_quantity: number | null;
        pre_order_note: string | null;
        status: { code: string; label: string };
        seller: { id: number; name: string };
    }[];
    created_at: string | null;
};

type ActiveSanction = {
    type: { code: string; label: string };
    reason: string | null;
    ends_at: string | null;
};

type Props = {
    orders: {
        data: BuyerOrder[];
        links?: PaginationLinkItem[];
        prev_page_url?: string | null;
        next_page_url?: string | null;
        current_page?: number;
        last_page?: number;
        from: number | null;
        to: number | null;
        total: number;
    };
    active_sanction: ActiveSanction | null;
};

type OrderFilterKey =
    | 'all'
    | 'unpaid'
    | 'packing'
    | 'shipping'
    | 'done'
    | 'cancelled';

const filterTabs: Array<{ key: OrderFilterKey; label: string }> = [
    { key: 'all', label: 'Semua' },
    { key: 'unpaid', label: 'Belum Bayar' },
    { key: 'packing', label: 'Diproses / Dikemas' },
    { key: 'shipping', label: 'Dikirim' },
    { key: 'done', label: 'Selesai' },
    { key: 'cancelled', label: 'Dibatalkan' },
];

function getInitialStatusFilter(): OrderFilterKey {
    if (typeof window === 'undefined') {
        return 'all';
    }

    const statusParam = new URLSearchParams(window.location.search).get(
        'status',
    );

    if (
        statusParam &&
        filterTabs.some((tab) => tab.key === (statusParam as OrderFilterKey))
    ) {
        return statusParam as OrderFilterKey;
    }

    return 'all';
}

function matchesOrderFilter(order: BuyerOrder, filter: OrderFilterKey): boolean {
    if (filter === 'all') {
        return true;
    }

    const orderStatus = order.status.code;
    const payStatus = order.payment.status.code;

    if (filter === 'unpaid') {
        return payStatus === 'unpaid' && orderStatus !== 'cancelled';
    }

    if (filter === 'packing') {
        return ['pending', 'in_production', 'packed', 'ready_for_pickup'].includes(
            orderStatus,
        );
    }

    if (filter === 'shipping') {
        return orderStatus === 'sent';
    }

    if (filter === 'done') {
        return orderStatus === 'completed';
    }

    if (filter === 'cancelled') {
        return orderStatus === 'cancelled';
    }

    return true;
}

export default function BuyerOrdersIndex({ orders, active_sanction }: Props) {
    const [statusFilter, setStatusFilter] = useState<OrderFilterKey>(
        getInitialStatusFilter,
    );

    const visibleOrders = orders.data.filter((order) =>
        matchesOrderFilter(order, statusFilter),
    );

    return (
        <>
            <Head title="Pesanan Saya" />

            <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                <header className="flex flex-col justify-between gap-4 border-b border-[#E6E2D8] pb-5 sm:flex-row sm:items-end">
                    <div className="space-y-1">
                        <h1 className="font-heading text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                            Pesanan Saya
                        </h1>
                        <p className="text-sm text-[#4B5563]">
                            Pantau status pembayaran, pengemasan, dan pengambilan
                            pesananmu.
                        </p>
                    </div>
                    <Button
                        asChild
                        variant="outline"
                        className="w-fit border-[#E6E2D8]"
                    >
                        <Link href={home()}>
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            Jelajahi Katalog
                        </Link>
                    </Button>
                </header>

                {active_sanction && (
                    <div
                        role="alert"
                        className="flex items-start gap-3 rounded-2xl border border-[#FDE68A] bg-[#FEF3C7]/70 p-4"
                    >
                        <AlertTriangle
                            className="mt-0.5 size-5 shrink-0 text-[#92400E]"
                            aria-hidden="true"
                        />
                        <div className="space-y-1 text-sm">
                            <p className="font-semibold text-[#92400E]">
                                Sanksi aktif: {active_sanction.type.label}
                                {active_sanction.ends_at &&
                                    ` (berlaku sampai ${formatDate(active_sanction.ends_at)})`}
                            </p>
                            {active_sanction.reason && (
                                <p className="text-[#92400E]">
                                    {active_sanction.reason}
                                </p>
                            )}
                            {active_sanction.type.code !== 'warning' && (
                                <p className="text-[#92400E]">
                                    Checkout dan pengiriman ulasan dibatasi
                                    selama masa sanksi berlangsung.
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {/* Status Filter Pills */}
                <div
                    role="tablist"
                    aria-label="Filter status pesanan"
                    className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
                >
                    {filterTabs.map((tab) => {
                        const active = statusFilter === tab.key;

                        return (
                            <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => setStatusFilter(tab.key)}
                                className={cn(
                                    'inline-flex min-h-11 shrink-0 items-center rounded-[10px] border px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none',
                                    active
                                        ? 'border-[#0059B8] bg-[#0059B8] text-white'
                                        : 'border-[#E6E2D8] bg-white text-[#4B5563] hover:border-[#0059B8]/40 hover:text-[#111827]',
                                )}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* Consumer Order Cards */}
                {visibleOrders.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={Package}
                        title={
                            orders.data.length === 0
                                ? 'Belum ada pesanan'
                                : 'Tidak ada pesanan pada filter ini'
                        }
                        description={
                            orders.data.length === 0
                                ? 'Semua pesanan yang kamu buat di EduCart akan tercatat rapi di sini.'
                                : 'Coba pilih status lain untuk melihat daftar pesananmu.'
                        }
                        action={
                            orders.data.length === 0
                                ? { label: 'Mulai Belanja', href: home() }
                                : {
                                      label: 'Tampilkan Semua',
                                      onClick: () => setStatusFilter('all'),
                                  }
                        }
                        className="border-[#E6E2D8]"
                    />
                ) : (
                    <div className="grid gap-4 md:grid-cols-2">
                        {visibleOrders.map((order) => (
                            <Link
                                key={order.id}
                                href={orderShow(order.id)}
                                className="group flex flex-col justify-between gap-4 rounded-2xl border border-[#E6E2D8] bg-white p-5 transition-colors hover:border-[#0059B8]/50 focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none"
                            >
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F3F1EC] pb-3">
                                        <div>
                                            <p className="font-heading text-base font-bold text-[#111827]">
                                                {order.code}
                                            </p>
                                            <p className="mt-0.5 text-xs text-[#57534E]">
                                                {formatDate(order.created_at)}
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <WorkspaceStatusBadge
                                                status={order.payment.status.code}
                                                label={order.payment.status.label}
                                            />
                                            <WorkspaceStatusBadge
                                                status={order.status.code}
                                                label={order.status.label}
                                            />
                                        </div>
                                    </div>

                                    <ul className="space-y-1.5 text-sm text-[#4B5563]">
                                        {order.items.map((item) => (
                                            <li
                                                key={item.id}
                                                className="flex items-baseline justify-between gap-3"
                                            >
                                                <span className="line-clamp-1 font-medium text-[#111827]">
                                                    {item.product_name}
                                                </span>
                                                <span className="shrink-0 text-xs text-[#57534E] tabular-nums">
                                                    x{item.quantity}
                                                    {item.is_pre_order &&
                                                        ` · PO ${item.pre_order_estimate_days}h`}
                                                </span>
                                            </li>
                                        ))}
                                        {order.items_count >
                                            order.items.length && (
                                            <li className="text-xs font-medium text-[#57534E]">
                                                +
                                                {order.items_count -
                                                    order.items.length}{' '}
                                                produk lainnya
                                            </li>
                                        )}
                                    </ul>
                                </div>

                                <div className="flex items-center justify-between border-t border-[#F3F1EC] pt-3">
                                    <div>
                                        <p className="text-xs text-[#57534E]">
                                            Total Pembayaran (
                                            {order.payment.method.label})
                                        </p>
                                        <p className="font-heading text-base font-bold text-[#111827] tabular-nums">
                                            {formatRupiah(order.total_price)}
                                        </p>
                                    </div>
                                    <span className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[#0059B8] group-hover:underline">
                                        Lihat Detail
                                        <ChevronRight
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </span>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}

                <WorkspacePagination
                    links={orders.links}
                    prevUrl={orders.prev_page_url}
                    nextUrl={orders.next_page_url}
                    currentPage={orders.current_page}
                    lastPage={orders.last_page}
                    from={orders.from}
                    to={orders.to}
                    total={orders.total}
                    itemLabel="pesanan"
                    className="border-[#E6E2D8]"
                />
            </div>
        </>
    );
}

BuyerOrdersIndex.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: ordersIndex() }],
};
