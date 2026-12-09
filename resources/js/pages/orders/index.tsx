import { Form, Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Check,
    ChevronRight,
    History,
    Layers,
    MessageCircle,
    Package,
    RotateCcw,
    Store,
} from 'lucide-react';
import { useState } from 'react';
import { BuyerPage } from '@/components/buyer/buyer-page';
import { StatusPill } from '@/components/buyer/status-pill';
import { OrderChatDialog } from '@/components/chat/order-chat-dialog';
import type { OrderChatDialogTarget } from '@/components/chat/order-chat-dialog';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import {
    WorkspaceEmptyState,
    WorkspacePagination,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { stageFromItemStatuses } from '@/lib/order-stage';
import type { OrderStage } from '@/lib/order-stage';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import {
    cancel as cancelOrder,
    complete as completeOrder,
    index as ordersIndex,
    reorder as reorderOrder,
    show as orderShow,
} from '@/routes/orders';
import type { OrderChatSellerTarget } from '@/types/chat';

type BuyerOrder = {
    id: number;
    code: string;
    pickup_location?: string | null;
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
    items_count: number;
    items: {
        id: number;
        product_name: string;
        product_image?: string | null;
        variant_name?: string | null;
        quantity: number;
        subtotal: number;
        is_pre_order: boolean;
        pre_order_estimate_days: number | null;
        pre_order_deadline: string | null;
        pre_order_min_quantity: number | null;
        pre_order_note: string | null;
        status: { code: string; label: string };
        seller: { id: number | null; name: string | null };
    }[];
    chat_sellers?: OrderChatSellerTarget[];
    created_at: string | null;
};

type ActiveSanction = {
    type: { code: string; label: string };
    reason: string | null;
    ends_at: string | null;
};

type OrderSummary = {
    active_count: number;
    completed_count: number;
    history_count: number;
    spent_this_semester: number;
    completed_this_semester: number;
    favourite_store: string | null;
    estimated_minutes_saved: number;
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
    summary?: OrderSummary;
};

type HistoryFilter = 'all' | 'collected' | 'cancelled';
type MobileSegment = 'active' | 'history';

const HISTORY_TABS: Array<{ key: HistoryFilter; label: string }> = [
    { key: 'all', label: 'Semua' },
    { key: 'collected', label: 'Selesai' },
    { key: 'cancelled', label: 'Dibatalkan' },
];

const MOBILE_PROGRESS_STEPS = ['Dibuat', 'Disiapkan', 'Siap', 'Selesai'];

const STAGE_STEP: Record<OrderStage, number> = {
    preparing: 1,
    ready: 2,
    collected: 3,
    cancelled: 0,
};

const ICON_TINTS = [
    'bg-[#E0E7FF]',
    'bg-[#FBCFE8]',
    'bg-[#FEF3C7]',
    'bg-[#DBEAFE]',
];

const formatDate = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              dateStyle: 'medium',
              timeStyle: 'short',
          }).format(new Date(value))
        : '-';

const formatShortDate = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
          }).format(new Date(value))
        : '-';

const formatTime = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
          }).format(new Date(value))
        : '--:--';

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

    return `Dipesan ${new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
    }).format(date)}`;
};

const shortDayLabel = (value: string | null): string => {
    if (!value) {
        return '-';
    }

    const date = new Date(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
        return 'hari ini';
    }

    if (date.toDateString() === yesterday.toDateString()) {
        return 'kemarin';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
    }).format(date);
};

const formatTimeSaved = (minutes: number): string => {
    if (minutes <= 0) {
        return '0 menit';
    }

    if (minutes < 60) {
        return `≈ ${minutes} menit`;
    }

    const hours = Math.round((minutes / 60) * 10) / 10;

    return `≈ ${hours} jam`;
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
    const names = [
        ...new Set(
            order.items
                .map((item) => item.seller?.name)
                .filter((name): name is string => Boolean(name)),
        ),
    ];

    return names.length > 1
        ? `${names[0]} +${names.length - 1}`
        : (names[0] ?? 'Outlet sekolah');
};

const counterNameOf = (order: BuyerOrder): string => {
    if (order.pickup_location) {
        return order.pickup_location;
    }

    return `counter ${outletsOf(order)}`;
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

const historyItemLabel = (order: BuyerOrder): string => {
    if (order.items_count > 1) {
        return `${order.items_count} item`;
    }

    const first = order.items[0];

    if (!first) {
        return '0 item';
    }

    return first.quantity > 1
        ? `${first.product_name} ×${first.quantity}`
        : first.product_name;
};

const historySubtext = (order: BuyerOrder, stage: OrderStage): string => {
    if (stage === 'cancelled') {
        return order.cancel_reason
            ? `dibatalkan (${order.cancel_reason})`
            : 'dibatalkan';
    }

    return `diambil di ${counterNameOf(order)}`;
};

const paymentInstruction = (order: BuyerOrder): string => {
    const method = order.payment.method.label.toLowerCase();

    if (order.payment.status.code === 'paid') {
        return `${order.payment.method.label} · lunas`;
    }

    return `bayar ${method} ${formatRupiah(order.total_price)}`;
};

const iconTintFor = (index: number): string =>
    ICON_TINTS[index % ICON_TINTS.length];

export default function BuyerOrdersIndex({
    orders,
    active_sanction,
    summary,
}: Props) {
    const pageUrl = usePage().url;
    const statusParam = new URLSearchParams(pageUrl.split('?')[1] ?? '').get(
        'status',
    );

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

    const resolvedSummary: OrderSummary = summary ?? {
        active_count: active.length,
        completed_count: history.filter(({ stage }) => stage === 'collected')
            .length,
        history_count: history.length,
        spent_this_semester: history
            .filter(({ stage }) => stage === 'collected')
            .reduce((sum, { order }) => sum + order.total_price, 0),
        completed_this_semester: history.filter(
            ({ stage }) => stage === 'collected',
        ).length,
        favourite_store: history[0] ? outletsOf(history[0].order) : null,
        estimated_minutes_saved:
            history.filter(({ stage }) => stage === 'collected').length * 15,
    };

    const [selectedId, setSelectedId] = useState<number | null>(
        active[0]?.order.id ?? null,
    );
    const [historyFilter, setHistoryFilter] = useState<HistoryFilter>(
        statusParam === 'done' ? 'collected' : 'all',
    );
    const [mobileSegment, setMobileSegment] = useState<MobileSegment>(
        statusParam === 'done' || (active.length === 0 && history.length > 0)
            ? 'history'
            : 'active',
    );
    const [reorderingId, setReorderingId] = useState<number | null>(null);
    const [completingId, setCompletingId] = useState<number | null>(null);
    const [cancelTarget, setCancelTarget] = useState<BuyerOrder | null>(null);
    const [chatDialogOpen, setChatDialogOpen] = useState(false);
    const [chatTarget, setChatTarget] = useState<OrderChatDialogTarget | null>(
        null,
    );

    const selected =
        active.find(({ order }) => order.id === selectedId) ??
        active[0] ??
        null;
    const readyEntries = active.filter(({ stage }) => stage === 'ready');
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

    const handleChatOrder = (order: BuyerOrder) => {
        const sellers = order.chat_sellers ?? [];

        if (sellers.length === 1) {
            const seller = sellers[0];
            setChatTarget({
                orderId: order.id,
                orderCode: order.code,
                sellerId: seller.seller_id,
                counterpartName: seller.seller_name,
                counterpartRole: 'Penjual',
            });
            setChatDialogOpen(true);

            return;
        }

        router.visit(orderShow(order.id));
    };

    const handleCompleteOrder = (order: BuyerOrder) => {
        if (completingId !== null) {
            return;
        }

        setCompletingId(order.id);
        router.post(
            completeOrder(order.id).url,
            {},
            {
                preserveScroll: true,
                onFinish: () => setCompletingId(null),
            },
        );
    };

    const handleReorder = (order: BuyerOrder) => {
        if (reorderingId !== null) {
            return;
        }

        setReorderingId(order.id);
        router.post(
            reorderOrder(order.id).url,
            {},
            {
                preserveScroll: true,
                onFinish: () => setReorderingId(null),
            },
        );
    };

    return (
        <>
            <Head title="Pesanan saya" />

            <BuyerPage>
                <header className="flex flex-col gap-0.5 lg:gap-1">
                    <h1 className="text-[22px] font-extrabold text-ink lg:text-[26px] lg:leading-tight">
                        Pesanan saya
                    </h1>
                    <p className="text-xs font-medium text-subtle lg:hidden">
                        Ambil di counter outlet · bayar sesuai metode
                    </p>
                    <p className="hidden text-sm font-medium text-subtle lg:block">
                        {resolvedSummary.active_count} pesanan aktif ·{' '}
                        {resolvedSummary.completed_this_semester} selesai
                        semester ini
                    </p>
                </header>

                {active_sanction && (
                    <div
                        role="alert"
                        className="flex items-start gap-3 rounded-[22px] bg-[#FEF3C7] p-4"
                    >
                        <AlertTriangle
                            className="mt-0.5 size-5 shrink-0 text-[#D97706]"
                            aria-hidden="true"
                        />
                        <div className="min-w-0 space-y-1 text-sm text-[#92400E]">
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
                    <>
                        {/* Mobile View (matches Mobile Buyer Orders in SmeCart.pen) */}
                        <div className="flex min-w-0 flex-col gap-4 lg:hidden">
                            <div
                                role="tablist"
                                aria-label="Pilih tab pesanan"
                                className="grid grid-cols-2 gap-1 rounded-full bg-white p-1"
                            >
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={mobileSegment === 'active'}
                                    onClick={() => setMobileSegment('active')}
                                    className={cn(
                                        'rounded-full py-2.5 text-[13px] font-bold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                        mobileSegment === 'active'
                                            ? 'bg-ink text-white'
                                            : 'text-subtle hover:text-ink',
                                    )}
                                >
                                    Aktif · {resolvedSummary.active_count}
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    aria-selected={mobileSegment === 'history'}
                                    onClick={() => setMobileSegment('history')}
                                    className={cn(
                                        'rounded-full py-2.5 text-[13px] font-bold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                        mobileSegment === 'history'
                                            ? 'bg-ink text-white'
                                            : 'text-subtle hover:text-ink',
                                    )}
                                >
                                    Riwayat · {resolvedSummary.history_count}
                                </button>
                            </div>

                            {mobileSegment === 'active' ? (
                                <div className="flex min-w-0 flex-col gap-3.5">
                                    {active.length === 0 ? (
                                        <div className="rounded-[24px] bg-white px-4 py-8 text-center">
                                            <p className="text-sm font-bold text-ink">
                                                Belum ada pesanan aktif
                                            </p>
                                            <p className="mt-1 text-xs font-medium text-subtle">
                                                Pesanan yang sedang disiapkan
                                                atau siap diambil akan muncul di
                                                sini.
                                            </p>
                                        </div>
                                    ) : (
                                        active.map(({ order, stage }, idx) => {
                                            const isExpanded =
                                                selected?.order.id === order.id;

                                            if (!isExpanded) {
                                                return (
                                                    <button
                                                        key={order.id}
                                                        type="button"
                                                        onClick={() =>
                                                            setSelectedId(
                                                                order.id,
                                                            )
                                                        }
                                                        className="flex w-full min-w-0 items-center gap-3 rounded-[20px] bg-white px-3.5 py-3 text-left transition-colors hover:bg-white/80 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                                    >
                                                        <span
                                                            className={cn(
                                                                'flex size-[38px] shrink-0 items-center justify-center rounded-full',
                                                                iconTintFor(
                                                                    idx,
                                                                ),
                                                            )}
                                                        >
                                                            <Store
                                                                className="size-4 text-ink"
                                                                aria-hidden="true"
                                                            />
                                                        </span>
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate text-[13px] font-bold text-ink">
                                                                {order.code} ·{' '}
                                                                {outletsOf(
                                                                    order,
                                                                )}
                                                            </span>
                                                            <span className="block truncate text-[11px] font-medium text-subtle">
                                                                {itemsSummary(
                                                                    order,
                                                                )}{' '}
                                                                ·{' '}
                                                                {shortDayLabel(
                                                                    order.created_at,
                                                                )}
                                                            </span>
                                                        </span>
                                                        <StatusPill
                                                            stage={stage}
                                                        />
                                                        <ChevronRight
                                                            className="size-[15px] shrink-0 text-subtle"
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                );
                                            }

                                            return (
                                                <MobileExpandedOrderCard
                                                    key={order.id}
                                                    order={order}
                                                    stage={stage}
                                                    completing={
                                                        completingId ===
                                                        order.id
                                                    }
                                                    onChat={() =>
                                                        handleChatOrder(order)
                                                    }
                                                    onCancel={() =>
                                                        setCancelTarget(order)
                                                    }
                                                    onComplete={() =>
                                                        handleCompleteOrder(
                                                            order,
                                                        )
                                                    }
                                                />
                                            );
                                        })
                                    )}

                                    <button
                                        type="button"
                                        onClick={() =>
                                            setMobileSegment('history')
                                        }
                                        className="flex w-full min-w-0 items-center gap-1.5 rounded-[14px] px-1 py-1 text-left text-xs font-semibold text-subtle transition-colors hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                    >
                                        <History
                                            className="size-3.5 shrink-0"
                                            aria-hidden="true"
                                        />
                                        <span className="min-w-0 flex-1 truncate">
                                            {
                                                resolvedSummary.completed_this_semester
                                            }{' '}
                                            selesai semester ini · lihat riwayat
                                        </span>
                                        <ChevronRight
                                            className="size-3.5 shrink-0"
                                            aria-hidden="true"
                                        />
                                    </button>
                                </div>
                            ) : (
                                <div className="flex min-w-0 flex-col gap-3.5">
                                    <div
                                        role="tablist"
                                        aria-label="Filter riwayat"
                                        className="flex w-fit gap-1 rounded-full bg-white p-1"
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
                                                    'rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors',
                                                    historyFilter === tab.key
                                                        ? 'bg-ink text-white'
                                                        : 'text-subtle hover:text-ink',
                                                )}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>

                                    {visibleHistory.length === 0 ? (
                                        <p className="rounded-[20px] bg-white px-4 py-6 text-center text-[13px] font-medium text-subtle">
                                            Belum ada riwayat pesanan pada
                                            filter ini.
                                        </p>
                                    ) : (
                                        <ul className="flex min-w-0 flex-col gap-3">
                                            {visibleHistory.map(
                                                ({ order, stage }) => (
                                                    <li
                                                        key={order.id}
                                                        className="flex min-w-0 flex-col gap-3 rounded-[20px] bg-white p-3.5"
                                                    >
                                                        <Link
                                                            href={orderShow(
                                                                order.id,
                                                            )}
                                                            className="flex min-w-0 items-center gap-3 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                                        >
                                                            <OrderThumbnail
                                                                order={order}
                                                                size="sm"
                                                            />
                                                            <div className="min-w-0 flex-1">
                                                                <p className="truncate text-[13px] font-bold text-ink">
                                                                    {order.code}{' '}
                                                                    ·{' '}
                                                                    {outletsOf(
                                                                        order,
                                                                    )}
                                                                </p>
                                                                <p className="truncate text-[11px] font-medium text-subtle">
                                                                    {historyItemLabel(
                                                                        order,
                                                                    )}{' '}
                                                                    ·{' '}
                                                                    {formatShortDate(
                                                                        order.created_at,
                                                                    )}
                                                                </p>
                                                            </div>
                                                            <StatusPill
                                                                stage={stage}
                                                            />
                                                        </Link>
                                                        <div className="flex items-center justify-between gap-3 border-t border-line/70 pt-2.5">
                                                            <span className="text-sm font-extrabold text-ink tabular-nums">
                                                                {formatRupiah(
                                                                    order.total_price,
                                                                )}
                                                            </span>
                                                            <button
                                                                type="button"
                                                                disabled={
                                                                    reorderingId !==
                                                                    null
                                                                }
                                                                onClick={() =>
                                                                    handleReorder(
                                                                        order,
                                                                    )
                                                                }
                                                                className="inline-flex items-center gap-1.5 rounded-full bg-canvas px-3.5 py-2 text-xs font-bold text-ink transition-colors hover:bg-line disabled:opacity-50"
                                                            >
                                                                {reorderingId ===
                                                                order.id ? (
                                                                    <Spinner className="size-3" />
                                                                ) : (
                                                                    <RotateCcw
                                                                        className="size-[13px]"
                                                                        aria-hidden="true"
                                                                    />
                                                                )}
                                                                Pesan lagi
                                                            </button>
                                                        </div>
                                                    </li>
                                                ),
                                            )}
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

                                    <SemesterSummaryBar
                                        summary={resolvedSummary}
                                        compact
                                    />
                                </div>
                            )}
                        </div>

                        {/* Desktop View (matches Buyer Orders in SmeCart.pen) */}
                        <div className="hidden lg:flex lg:items-stretch lg:gap-[18px]">
                            <section
                                aria-labelledby="active-orders-heading"
                                className="flex w-[460px] shrink-0 flex-col gap-3.5 rounded-[32px] bg-white p-5"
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
                                                        (
                                                            { order, stage },
                                                            idx,
                                                        ) => {
                                                            const isSelected =
                                                                selected?.order
                                                                    .id ===
                                                                order.id;

                                                            return (
                                                                <button
                                                                    key={
                                                                        order.id
                                                                    }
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
                                                                            : 'border-transparent bg-canvas hover:bg-line/70',
                                                                    )}
                                                                >
                                                                    <span
                                                                        className={cn(
                                                                            'flex size-[34px] shrink-0 items-center justify-center rounded-full',
                                                                            isSelected
                                                                                ? 'bg-white'
                                                                                : iconTintFor(
                                                                                      idx +
                                                                                          1,
                                                                                  ),
                                                                        )}
                                                                    >
                                                                        <Store
                                                                            className="size-[15px] text-ink"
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
                                                                            {counterNameOf(
                                                                                order,
                                                                            )}{' '}
                                                                            ·{' '}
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

                                        {readyEntries.length > 0 && (
                                            <p className="flex items-center gap-2.5 rounded-[18px] bg-ink px-3.5 py-2.5 text-xs font-semibold text-white">
                                                <Layers
                                                    className="size-[15px] shrink-0 text-[#A5B4FC]"
                                                    aria-hidden="true"
                                                />
                                                <span className="truncate">
                                                    {readyEntries.length === 1
                                                        ? `${readyEntries[0].order.code} siap diambil di ${counterNameOf(readyEntries[0].order)}`
                                                        : `${readyEntries.length} pesanan siap diambil di counter outlet`}
                                                </span>
                                            </p>
                                        )}

                                        {selected && (
                                            <DesktopActiveOrderDetail
                                                order={selected.order}
                                                stage={selected.stage}
                                                completing={
                                                    completingId ===
                                                    selected.order.id
                                                }
                                                onChat={() =>
                                                    handleChatOrder(
                                                        selected.order,
                                                    )
                                                }
                                                onCancel={() =>
                                                    setCancelTarget(
                                                        selected.order,
                                                    )
                                                }
                                                onComplete={() =>
                                                    handleCompleteOrder(
                                                        selected.order,
                                                    )
                                                }
                                            />
                                        )}
                                    </>
                                )}
                            </section>

                            <section
                                aria-labelledby="order-history-heading"
                                className="flex min-w-0 flex-1 flex-col gap-1.5 rounded-[32px] bg-white p-6"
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
                                        Belum ada riwayat pesanan pada filter
                                        ini.
                                    </p>
                                ) : (
                                    <ul className="flex flex-col">
                                        {visibleHistory.map(
                                            ({ order, stage }) => (
                                                <li
                                                    key={order.id}
                                                    className="flex items-center gap-3.5 border-b border-line py-2.5 last:border-b-0"
                                                >
                                                    <Link
                                                        href={orderShow(
                                                            order.id,
                                                        )}
                                                        className="flex min-w-0 flex-1 items-center gap-3.5 rounded-[16px] py-0.5 transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                                    >
                                                        <OrderThumbnail
                                                            order={order}
                                                            size="md"
                                                        />
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate text-sm font-bold text-ink">
                                                                {order.code} ·{' '}
                                                                {outletsOf(
                                                                    order,
                                                                )}{' '}
                                                                ·{' '}
                                                                {historyItemLabel(
                                                                    order,
                                                                )}
                                                            </span>
                                                            <span className="block truncate text-xs font-medium text-subtle">
                                                                {formatShortDate(
                                                                    order.created_at,
                                                                )}{' '}
                                                                ·{' '}
                                                                {historySubtext(
                                                                    order,
                                                                    stage,
                                                                )}
                                                            </span>
                                                        </span>
                                                    </Link>
                                                    <span className="w-[110px] shrink-0">
                                                        <StatusPill
                                                            stage={stage}
                                                            size="md"
                                                        />
                                                    </span>
                                                    <span className="w-[100px] shrink-0 text-right text-sm font-extrabold text-ink tabular-nums">
                                                        {formatRupiah(
                                                            order.total_price,
                                                        )}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            reorderingId !==
                                                            null
                                                        }
                                                        onClick={() =>
                                                            handleReorder(order)
                                                        }
                                                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-canvas px-3.5 py-2 text-xs font-bold text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50"
                                                    >
                                                        {reorderingId ===
                                                        order.id ? (
                                                            <Spinner className="size-3" />
                                                        ) : (
                                                            <RotateCcw
                                                                className="size-[13px]"
                                                                aria-hidden="true"
                                                            />
                                                        )}
                                                        Pesan lagi
                                                    </button>
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                )}

                                <div className="flex-1" />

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

                                <div className="pt-3">
                                    <SemesterSummaryBar
                                        summary={resolvedSummary}
                                    />
                                </div>
                            </section>
                        </div>
                    </>
                )}
            </BuyerPage>

            <OrderChatDialog
                open={chatDialogOpen}
                onOpenChange={setChatDialogOpen}
                target={chatTarget}
            />

            <CancelOrderDialog
                order={cancelTarget}
                onClose={() => setCancelTarget(null)}
            />
        </>
    );
}

function OrderThumbnail({
    order,
    size,
}: {
    order: BuyerOrder;
    size: 'sm' | 'md';
}) {
    const firstItem = order.items[0];
    const imageSrc = productImageUrl(firstItem?.product_image ?? null);

    return (
        <span
            className={cn(
                'flex shrink-0 items-center justify-center overflow-hidden bg-canvas',
                size === 'md'
                    ? 'size-[52px] rounded-[16px]'
                    : 'size-12 rounded-[14px]',
            )}
        >
            {imageSrc ? (
                <img
                    src={imageSrc}
                    alt={firstItem?.product_name ?? order.code}
                    className="size-full object-cover"
                    loading="lazy"
                />
            ) : (
                <Package className="size-5 text-subtle" aria-hidden="true" />
            )}
        </span>
    );
}

function DesktopActiveOrderDetail({
    order,
    stage,
    completing,
    onChat,
    onCancel,
    onComplete,
}: {
    order: BuyerOrder;
    stage: OrderStage;
    completing: boolean;
    onChat: () => void;
    onCancel: () => void;
    onComplete: () => void;
}) {
    const step = STAGE_STEP[stage];
    const outlet = outletsOf(order);
    const counter = counterNameOf(order);
    const timeline = [
        {
            key: 'placed',
            label: 'Pesanan dibuat',
            hint: `${formatTime(order.created_at)} · ${outlet}`,
        },
        {
            key: 'preparing',
            label: 'Disiapkan',
            hint: 'Petugas piket bertugas · estimasi ~10 menit',
        },
        {
            key: 'ready',
            label: 'Siap diambil',
            hint: `Kami kabari saat siap · ambil di ${counter}`,
        },
        {
            key: 'collected',
            label: 'Selesai',
            hint: 'Serah terima pesanan di counter',
        },
    ];

    return (
        <div className="flex flex-1 flex-col gap-3.5 border-t border-line pt-3.5">
            <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                    <Link
                        href={orderShow(order.id)}
                        className="block truncate text-[17px] font-extrabold text-ink transition-colors hover:text-brand"
                    >
                        {order.code}
                    </Link>
                    <p className="truncate text-xs font-medium text-subtle">
                        {itemsSummary(order)} ·{' '}
                        {formatRupiah(order.total_price)}
                    </p>
                </div>
                <StatusPill stage={stage} size="md" />
            </div>

            <div className="flex flex-col items-center gap-0.5 rounded-[28px] bg-brand px-5 py-4 text-center">
                <p className="text-[10px] font-bold tracking-[1px] text-[#C7D2FE] uppercase">
                    Kode pengambilan
                </p>
                <p className="text-[32px] leading-tight font-extrabold tracking-[2px] break-all text-white">
                    {order.code}
                </p>
                <p className="text-xs font-semibold text-[#E0E7FF]">
                    Tunjukkan kode ini di {counter} ·{' '}
                    {paymentInstruction(order)}
                </p>
            </div>

            <ol className="flex flex-col">
                {timeline.map((item, index) => {
                    const past = index < step;
                    const current = index === step;
                    const activeStep = past || current;

                    return (
                        <li key={item.key} className="flex gap-3.5">
                            <span className="flex flex-col items-center">
                                <span
                                    className={cn(
                                        'flex size-[22px] items-center justify-center rounded-full',
                                        past && 'bg-brand text-white',
                                        current &&
                                            'border-2 border-brand bg-brand-soft',
                                        !activeStep && 'bg-canvas',
                                    )}
                                >
                                    {past && (
                                        <Check
                                            className="size-3"
                                            strokeWidth={3}
                                            aria-hidden="true"
                                        />
                                    )}
                                </span>
                                {index < timeline.length - 1 && (
                                    <span
                                        className={cn(
                                            'w-0.5 flex-1',
                                            past ? 'bg-brand' : 'bg-line',
                                        )}
                                    />
                                )}
                            </span>
                            <span className="flex flex-col gap-0.5 pt-px pb-3">
                                <span
                                    className={cn(
                                        'text-sm',
                                        activeStep
                                            ? 'font-bold text-ink'
                                            : 'font-semibold text-subtle',
                                    )}
                                >
                                    {item.label}
                                </span>
                                <span className="text-xs font-medium text-subtle">
                                    {item.hint}
                                </span>
                            </span>
                        </li>
                    );
                })}
            </ol>

            <div className="flex-1" />

            <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                    type="button"
                    onClick={onChat}
                    className="flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-4 text-[13px] font-bold text-white transition-colors hover:bg-ink/90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <MessageCircle className="size-4" aria-hidden="true" />
                    Chat penjual
                </button>

                {order.can_cancel ? (
                    <button
                        type="button"
                        onClick={onCancel}
                        className="flex h-11 items-center justify-center rounded-full border border-line bg-white px-4 text-[13px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]/40 focus-visible:ring-2 focus-visible:ring-[#B91C1C] focus-visible:outline-none"
                    >
                        Batalkan pesanan
                    </button>
                ) : order.can_complete ? (
                    <button
                        type="button"
                        disabled={completing}
                        onClick={onComplete}
                        className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-brand bg-brand-soft px-4 text-[13px] font-bold text-brand-strong transition-colors hover:bg-brand hover:text-white disabled:opacity-60"
                    >
                        {completing && <Spinner className="size-3.5" />}
                        Tandai selesai
                    </button>
                ) : (
                    <Link
                        href={orderShow(order.id)}
                        className="flex h-11 items-center justify-center rounded-full border border-line bg-white px-4 text-[13px] font-bold text-ink transition-colors hover:bg-canvas"
                    >
                        Lihat detail
                    </Link>
                )}
            </div>
        </div>
    );
}

function MobileExpandedOrderCard({
    order,
    stage,
    completing,
    onChat,
    onCancel,
    onComplete,
}: {
    order: BuyerOrder;
    stage: OrderStage;
    completing: boolean;
    onChat: () => void;
    onCancel: () => void;
    onComplete: () => void;
}) {
    const step = STAGE_STEP[stage];
    const counter = counterNameOf(order);
    const stageHint =
        stage === 'ready'
            ? `Pesanan siap diambil di ${counter}`
            : 'Petugas piket sedang menyiapkan pesananmu · estimasi ~10 menit';

    return (
        <article className="flex min-w-0 flex-col gap-3.5 rounded-[24px] border border-brand bg-white p-4">
            <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-brand-soft">
                    <Store className="size-4 text-ink" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                    <Link
                        href={orderShow(order.id)}
                        className="block truncate text-[13px] font-bold text-ink hover:text-brand"
                    >
                        {order.code} · {outletsOf(order)}
                    </Link>
                    <p className="truncate text-[11px] font-medium text-subtle">
                        {itemsSummary(order)} ·{' '}
                        {formatRupiah(order.total_price)}
                    </p>
                </div>
                <StatusPill stage={stage} />
            </div>

            <div className="flex flex-col items-center gap-0.5 rounded-[20px] bg-brand px-4 py-3.5 text-center">
                <p className="text-[10px] font-bold tracking-[1px] text-[#C7D2FE] uppercase">
                    Kode pengambilan
                </p>
                <p className="text-[28px] leading-tight font-extrabold tracking-[2px] break-all text-white">
                    {order.code}
                </p>
                <p className="text-[11px] font-semibold text-[#E0E7FF]">
                    Tunjukkan di {counter} · {paymentInstruction(order)}
                </p>
            </div>

            <div className="flex flex-col gap-2">
                <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                    {MOBILE_PROGRESS_STEPS.map((label, index) => (
                        <span
                            key={label}
                            className={cn(
                                'h-1.5 rounded-full',
                                index < step && 'bg-brand',
                                index === step && 'bg-[#A5B4FC]',
                                index > step && 'bg-line',
                            )}
                        />
                    ))}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                    {MOBILE_PROGRESS_STEPS.map((label, index) => (
                        <span
                            key={label}
                            className={cn(
                                'truncate text-[10px]',
                                index <= step
                                    ? 'font-bold text-ink'
                                    : 'font-semibold text-subtle',
                            )}
                        >
                            {label}
                        </span>
                    ))}
                </div>
                <p className="text-[11px] font-medium text-subtle">
                    {stageHint}
                </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
                <button
                    type="button"
                    onClick={onChat}
                    className="flex h-11 items-center justify-center gap-2 rounded-full bg-ink px-3 text-[13px] font-bold text-white transition-colors hover:bg-ink/90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <MessageCircle className="size-[15px]" aria-hidden="true" />
                    Chat outlet
                </button>

                {order.can_cancel ? (
                    <button
                        type="button"
                        onClick={onCancel}
                        className="flex h-11 items-center justify-center rounded-full border border-line bg-white px-3 text-[13px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FEE2E2]/40 focus-visible:ring-2 focus-visible:ring-[#B91C1C] focus-visible:outline-none"
                    >
                        Batalkan
                    </button>
                ) : order.can_complete ? (
                    <button
                        type="button"
                        disabled={completing}
                        onClick={onComplete}
                        className="flex h-11 items-center justify-center gap-1.5 rounded-full border border-brand bg-brand-soft px-3 text-[13px] font-bold text-brand-strong disabled:opacity-60"
                    >
                        {completing && <Spinner className="size-3.5" />}
                        Selesai
                    </button>
                ) : (
                    <Link
                        href={orderShow(order.id)}
                        className="flex h-11 items-center justify-center rounded-full border border-line bg-white px-3 text-[13px] font-bold text-ink transition-colors hover:bg-canvas"
                    >
                        Detail
                    </Link>
                )}
            </div>
        </article>
    );
}

function SemesterSummaryBar({
    summary,
    compact = false,
}: {
    summary: OrderSummary;
    compact?: boolean;
}) {
    return (
        <div
            className={cn(
                'grid gap-4',
                compact
                    ? 'grid-cols-2 rounded-[20px] bg-white p-4'
                    : 'grid-cols-4 rounded-[24px] bg-canvas px-5 py-4',
            )}
        >
            <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xs font-medium text-subtle">
                    Belanja semester ini
                </span>
                <span className="truncate text-base font-extrabold text-ink tabular-nums">
                    {formatRupiah(summary.spent_this_semester)}
                </span>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xs font-medium text-subtle">
                    Total pesanan
                </span>
                <span className="truncate text-base font-extrabold text-ink tabular-nums">
                    {summary.completed_this_semester}
                </span>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xs font-medium text-subtle">
                    Outlet favorit
                </span>
                <span className="truncate text-base font-extrabold text-ink">
                    {summary.favourite_store ?? 'Belum ada'}
                </span>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
                <span className="text-xs font-medium text-subtle">
                    Hemat waktu antre
                </span>
                <span className="truncate text-base font-extrabold text-ink">
                    {formatTimeSaved(summary.estimated_minutes_saved)}
                </span>
            </div>
        </div>
    );
}

function CancelOrderDialog({
    order,
    onClose,
}: {
    order: BuyerOrder | null;
    onClose: () => void;
}) {
    return (
        <Dialog
            open={order !== null}
            onOpenChange={(open) => !open && onClose()}
        >
            <DialogContent className="rounded-[28px] sm:max-w-md">
                {order && (
                    <>
                        <DialogHeader>
                            <DialogTitle>
                                Batalkan pesanan {order.code}
                            </DialogTitle>
                            <DialogDescription>
                                Item yang belum dibayar dan belum selesai akan
                                dibatalkan. Pembatalan berulang dapat
                                mempengaruhi riwayat akunmu.
                            </DialogDescription>
                        </DialogHeader>

                        <Form
                            {...cancelOrder.form(order.id)}
                            onSuccess={onClose}
                            className="space-y-4"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="space-y-2">
                                        <Label htmlFor="orders-cancel-reason">
                                            Alasan pembatalan (opsional)
                                        </Label>
                                        <Textarea
                                            id="orders-cancel-reason"
                                            name="cancel_reason"
                                            rows={3}
                                            placeholder="Contoh: salah pilih produk atau jadwal ambil berubah"
                                        />
                                        <InputError
                                            message={errors.cancel_reason}
                                        />
                                    </div>

                                    {order.cancellable_items.length > 0 && (
                                        <div className="rounded-[18px] bg-canvas p-3 text-xs text-subtle">
                                            <p className="font-bold text-ink">
                                                Item yang dibatalkan (
                                                {order.cancellable_items.length}
                                                ):
                                            </p>
                                            <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                                                {order.cancellable_items.map(
                                                    (item) => (
                                                        <li key={item.id}>
                                                            {item.name} ×
                                                            {item.quantity}
                                                        </li>
                                                    ),
                                                )}
                                            </ul>
                                        </div>
                                    )}

                                    <DialogFooter className="gap-2 sm:gap-2">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={onClose}
                                            className="rounded-full"
                                        >
                                            Kembali
                                        </Button>
                                        <Button
                                            type="submit"
                                            variant="destructive"
                                            disabled={processing}
                                            className="rounded-full"
                                        >
                                            {processing && (
                                                <Spinner className="size-4" />
                                            )}
                                            Ya, batalkan pesanan
                                        </Button>
                                    </DialogFooter>
                                </>
                            )}
                        </Form>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

BuyerOrdersIndex.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: ordersIndex() }],
};
