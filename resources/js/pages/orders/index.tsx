import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    Check,
    Layers,
    Package,
    Store,
} from 'lucide-react';
import { useState } from 'react';
import { BuyerPage, BuyerPageTitle } from '@/components/buyer/buyer-page';
import { StatusPill } from '@/components/buyer/status-pill';
import { Button } from '@/components/ui/button';
import {
    WorkspaceEmptyState,
    WorkspacePagination,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { stageFromItemStatuses } from '@/lib/order-stage';
import type { OrderStage } from '@/lib/order-stage';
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

type HistoryFilter = 'all' | 'collected' | 'cancelled';

const HISTORY_TABS: Array<{ key: HistoryFilter; label: string }> = [
    { key: 'all', label: 'Semua' },
    { key: 'collected', label: 'Selesai' },
    { key: 'cancelled', label: 'Dibatalkan' },
];

const TIMELINE: Array<{ key: string; label: string; hint: string }> = [
    {
        key: 'placed',
        label: 'Pesanan dibuat',
        hint: 'Outlet menerima pesananmu',
    },
    {
        key: 'preparing',
        label: 'Disiapkan',
        hint: 'Petugas piket sedang menyiapkan',
    },
    { key: 'ready', label: 'Siap diambil', hint: 'Datang ke counter outlet' },
    { key: 'collected', label: 'Selesai', hint: 'Pesanan sudah diterima' },
];

const STAGE_STEP: Record<OrderStage, number> = {
    preparing: 1,
    ready: 2,
    collected: 3,
    cancelled: 0,
};

const dayLabel = (value: string | null): string => {
    if (!value) {
        return 'Tanpa tanggal';
    }

    const date = new Date(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
        return 'Dipesan hari ini';
    }

    if (date.toDateString() === yesterday.toDateString()) {
        return 'Dipesan kemarin';
    }

    return `Dipesan ${new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short' }).format(date)}`;
};

/** Same rule as the backend BuyerOrderStage: ready only when every open item is ready. */
const orderStage = (order: BuyerOrder): OrderStage => {
    if (order.status.code === 'completed') {
        return 'collected';
    }

    if (order.status.code === 'cancelled') {
        return 'cancelled';
    }

    const stage = stageFromItemStatuses(
        order.items.map((item) => item.status.code),
    );

    return stage === 'collected' || stage === 'cancelled' ? 'preparing' : stage;
};

const outletsOf = (order: BuyerOrder): string => {
    const names = [...new Set(order.items.map((item) => item.seller.name))];

    return names.length > 1
        ? `${names[0]} +${names.length - 1}`
        : (names[0] ?? 'Outlet sekolah');
};

const itemsSummary = (order: BuyerOrder): string => {
    const shown = order.items
        .slice(0, 2)
        .map((item) =>
            item.quantity > 1
                ? `${item.product_name} ×${item.quantity}`
                : item.product_name,
        )
        .join(', ');
    const more = order.items_count - Math.min(order.items.length, 2);

    return more > 0 ? `${shown} +${more}` : shown;
};

export default function BuyerOrdersIndex({ orders, active_sanction }: Props) {
    const withStage = orders.data.map((order) => ({
        order,
        stage: orderStage(order),
    }));
    const active = withStage
        .filter(({ stage }) => stage === 'preparing' || stage === 'ready')
        .sort(
            (a, b) =>
                (a.stage === 'ready' ? 0 : 1) - (b.stage === 'ready' ? 0 : 1),
        );
    const history = withStage.filter(
        ({ stage }) => stage === 'collected' || stage === 'cancelled',
    );

    const [selectedId, setSelectedId] = useState<number | null>(
        active[0]?.order.id ?? null,
    );
    const [historyFilter, setHistoryFilter] = useState<HistoryFilter>('all');

    const selected =
        active.find(({ order }) => order.id === selectedId) ??
        active[0] ??
        null;
    const readyCount = active.filter(({ stage }) => stage === 'ready').length;
    const visibleHistory = history.filter(
        ({ stage }) => historyFilter === 'all' || stage === historyFilter,
    );

    const groups = active.reduce<
        Array<{ label: string; items: typeof active }>
    >((acc, entry) => {
        const label = dayLabel(entry.order.created_at);
        const group = acc.find((g) => g.label === label);

        if (group) {
            group.items.push(entry);
        } else {
            acc.push({ label, items: [entry] });
        }

        return acc;
    }, []);

    return (
        <>
            <Head title="Pesanan saya" />

            <BuyerPage>
                <BuyerPageTitle
                    title="Pesanan saya"
                    subtitle={`${active.length} pesanan aktif · ${orders.total} pesanan tercatat`}
                />

                {active_sanction && (
                    <div
                        role="alert"
                        className="flex items-start gap-3 rounded-[22px] bg-[#FEF3C7] p-4"
                    >
                        <AlertTriangle
                            className="mt-0.5 size-5 shrink-0 text-[#D97706]"
                            aria-hidden="true"
                        />
                        <div className="space-y-1 text-sm text-[#92400E]">
                            <p className="font-bold">
                                Sanksi aktif: {active_sanction.type.label}
                                {active_sanction.ends_at &&
                                    ` (berlaku sampai ${formatDate(active_sanction.ends_at)})`}
                            </p>
                            {active_sanction.reason && (
                                <p className="font-medium">
                                    {active_sanction.reason}
                                </p>
                            )}
                            {active_sanction.type.code !== 'warning' && (
                                <p className="font-medium">
                                    Checkout dan pengiriman ulasan dibatasi
                                    selama masa sanksi berlangsung.
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {orders.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={Package}
                        title="Belum ada pesanan"
                        description="Semua pesanan yang kamu buat di SmeCart akan tercatat di sini."
                        action={{ label: 'Mulai belanja', href: home() }}
                    />
                ) : (
                    <div className="flex flex-col gap-[18px] lg:flex-row lg:items-start">
                        <section
                            aria-labelledby="active-orders-heading"
                            className="flex flex-col gap-3.5 rounded-[28px] bg-white p-4 sm:rounded-[32px] sm:p-5 lg:w-[460px] lg:shrink-0"
                        >
                            <div className="flex items-center gap-2">
                                <h2
                                    id="active-orders-heading"
                                    className="flex-1 text-base font-extrabold text-ink"
                                >
                                    Pesanan aktif
                                </h2>
                                <span className="rounded-full bg-ink px-2.5 py-[3px] text-[11px] font-extrabold text-white tabular-nums">
                                    {active.length}
                                </span>
                            </div>

                            {active.length === 0 ? (
                                <p className="rounded-[18px] bg-canvas px-4 py-6 text-center text-[13px] font-medium text-subtle">
                                    Tidak ada pesanan yang sedang disiapkan.
                                </p>
                            ) : (
                                <>
                                    <div
                                        className="flex flex-col gap-1.5"
                                        role="listbox"
                                        aria-label="Pilih pesanan aktif"
                                    >
                                        {groups.map((group) => (
                                            <div
                                                key={group.label}
                                                className="flex flex-col gap-1.5"
                                            >
                                                <p className="px-1 pt-1 text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                                                    {group.label}
                                                </p>
                                                {group.items.map(
                                                    ({ order, stage }) => {
                                                        const isSelected =
                                                            selected?.order
                                                                .id ===
                                                            order.id;

                                                        return (
                                                            <button
                                                                key={order.id}
                                                                type="button"
                                                                role="option"
                                                                aria-selected={
                                                                    isSelected
                                                                }
                                                                onClick={() =>
                                                                    setSelectedId(
                                                                        order.id,
                                                                    )
                                                                }
                                                                className={cn(
                                                                    'flex items-center gap-3 rounded-[18px] border px-3 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                                                    isSelected
                                                                        ? 'border-brand bg-brand-soft'
                                                                        : 'border-transparent bg-canvas hover:bg-line',
                                                                )}
                                                            >
                                                                <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-white">
                                                                    <Store
                                                                        className="size-4 text-ink"
                                                                        aria-hidden="true"
                                                                    />
                                                                </span>
                                                                <span className="min-w-0 flex-1">
                                                                    <span className="block truncate text-[13px] font-bold text-ink">
                                                                        {
                                                                            order.code
                                                                        }{' '}
                                                                        ·{' '}
                                                                        {outletsOf(
                                                                            order,
                                                                        )}
                                                                    </span>
                                                                    <span className="block truncate text-[11px] font-medium text-subtle">
                                                                        {itemsSummary(
                                                                            order,
                                                                        )}
                                                                    </span>
                                                                </span>
                                                                <StatusPill
                                                                    stage={
                                                                        stage
                                                                    }
                                                                />
                                                            </button>
                                                        );
                                                    },
                                                )}
                                            </div>
                                        ))}
                                    </div>

                                    {readyCount > 0 && (
                                        <p className="flex items-center gap-2.5 rounded-[18px] bg-ink px-3.5 py-2.5 text-xs font-semibold text-white">
                                            <Layers
                                                className="size-[15px] shrink-0 text-[#A5B4FC]"
                                                aria-hidden="true"
                                            />
                                            {readyCount} pesanan siap diambil di
                                            counter outlet
                                        </p>
                                    )}

                                    {selected && (
                                        <ActiveOrderDetail
                                            order={selected.order}
                                            stage={selected.stage}
                                        />
                                    )}
                                </>
                            )}
                        </section>

                        <section
                            aria-labelledby="order-history-heading"
                            className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-[28px] bg-white p-4 sm:rounded-[32px] sm:p-6"
                        >
                            <div className="flex flex-wrap items-center gap-3 pb-3">
                                <h2
                                    id="order-history-heading"
                                    className="flex-1 text-lg font-extrabold text-ink"
                                >
                                    Riwayat pesanan
                                </h2>
                                <div
                                    role="tablist"
                                    aria-label="Filter riwayat"
                                    className="flex gap-1 rounded-full bg-canvas p-1"
                                >
                                    {HISTORY_TABS.map((tab) => (
                                        <button
                                            key={tab.key}
                                            type="button"
                                            role="tab"
                                            aria-selected={
                                                historyFilter === tab.key
                                            }
                                            onClick={() =>
                                                setHistoryFilter(tab.key)
                                            }
                                            className={cn(
                                                'rounded-full px-3.5 py-[7px] text-xs font-bold transition-colors',
                                                historyFilter === tab.key
                                                    ? 'bg-white text-ink'
                                                    : 'text-subtle hover:text-ink',
                                            )}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {visibleHistory.length === 0 ? (
                                <p className="rounded-[18px] bg-canvas px-4 py-6 text-center text-[13px] font-medium text-subtle">
                                    Belum ada riwayat pesanan pada filter ini.
                                </p>
                            ) : (
                                <ul className="flex flex-col">
                                    {visibleHistory.map(({ order, stage }) => (
                                        <li
                                            key={order.id}
                                            className="border-b border-line last:border-b-0"
                                        >
                                            <Link
                                                href={orderShow(order.id)}
                                                className="flex items-center gap-3.5 rounded-[16px] py-2.5 transition-colors hover:bg-canvas/60 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:px-1"
                                            >
                                                <span className="flex size-12 shrink-0 items-center justify-center rounded-[16px] bg-canvas">
                                                    <Package
                                                        className="size-5 text-subtle"
                                                        aria-hidden="true"
                                                    />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-sm font-bold text-ink">
                                                        {order.code} ·{' '}
                                                        {outletsOf(order)} ·{' '}
                                                        {order.items_count} item
                                                    </span>
                                                    <span className="block truncate text-xs font-medium text-subtle">
                                                        {formatDate(
                                                            order.created_at,
                                                        )}
                                                    </span>
                                                </span>
                                                <span className="hidden w-[110px] sm:block">
                                                    <StatusPill
                                                        stage={stage}
                                                        size="md"
                                                    />
                                                </span>
                                                <span className="w-[100px] text-right text-sm font-extrabold text-ink tabular-nums">
                                                    {formatRupiah(
                                                        order.total_price,
                                                    )}
                                                </span>
                                                <ArrowRight
                                                    className="hidden size-4 text-subtle sm:block"
                                                    aria-hidden="true"
                                                />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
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
                            />
                        </section>
                    </div>
                )}
            </BuyerPage>
        </>
    );
}

function ActiveOrderDetail({
    order,
    stage,
}: {
    order: BuyerOrder;
    stage: OrderStage;
}) {
    const step = STAGE_STEP[stage];
    const unpaid = order.payment.status.code === 'unpaid';

    return (
        <div className="flex flex-col gap-3.5 border-t border-line pt-3.5">
            <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                    <p className="text-[17px] font-extrabold text-ink">
                        {order.code}
                    </p>
                    <p className="truncate text-xs font-medium text-subtle">
                        {itemsSummary(order)} ·{' '}
                        {formatRupiah(order.total_price)}
                    </p>
                </div>
                <StatusPill stage={stage} size="md" />
            </div>

            <div className="flex flex-col gap-0.5 rounded-[28px] bg-brand px-5 py-4">
                <p className="text-[10px] font-bold tracking-[1px] text-[#C7D2FE] uppercase">
                    Kode pesanan
                </p>
                <p className="text-xl font-extrabold tracking-[1px] break-all text-white sm:text-[28px] sm:tracking-[2px]">
                    {order.code}
                </p>
                <p className="text-xs font-semibold text-[#E0E7FF]">
                    Tunjukkan kode ini di counter {outletsOf(order)} ·{' '}
                    {order.payment.method.label}
                    {unpaid && ' (belum dibayar)'}
                </p>
            </div>

            <ol className="flex flex-col">
                {TIMELINE.map((item, index) => {
                    const done = index <= step;
                    const current = index === step;

                    return (
                        <li key={item.key} className="flex gap-3.5">
                            <span className="flex flex-col items-center">
                                <span
                                    className={cn(
                                        'flex size-5 items-center justify-center rounded-full border-2',
                                        done
                                            ? 'border-brand bg-brand text-white'
                                            : 'border-line bg-white',
                                    )}
                                >
                                    {done && !current && (
                                        <Check
                                            className="size-3"
                                            strokeWidth={3}
                                            aria-hidden="true"
                                        />
                                    )}
                                    {current && (
                                        <span className="size-1.5 rounded-full bg-white" />
                                    )}
                                </span>
                                {index < TIMELINE.length - 1 && (
                                    <span
                                        className={cn(
                                            'w-0.5 flex-1',
                                            index < step
                                                ? 'bg-brand'
                                                : 'bg-line',
                                        )}
                                    />
                                )}
                            </span>
                            <span className="flex flex-col gap-0.5 pt-px pb-3">
                                <span
                                    className={cn(
                                        'text-[13px] font-bold',
                                        done ? 'text-ink' : 'text-subtle',
                                    )}
                                >
                                    {item.label}
                                </span>
                                <span className="text-[11px] font-medium text-subtle">
                                    {item.hint}
                                </span>
                            </span>
                        </li>
                    );
                })}
            </ol>

            <Button asChild variant="secondary" className="h-12 w-full">
                <Link href={orderShow(order.id)}>
                    Detail, chat & pembatalan
                    <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
            </Button>
        </div>
    );
}

BuyerOrdersIndex.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: ordersIndex() }],
};
