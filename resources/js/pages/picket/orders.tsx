import { Head, router, usePage } from '@inertiajs/react';
import {
    Calendar,
    Check,
    CheckCircle2,
    CircleX,
    Info,
    ClipboardList,
    Loader2,
    Search,
    StickyNote,
    Store,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { SellerRefundPanel } from '@/components/orders/seller-refund-panel';
import { PauseUnitButton } from '@/components/pause-unit-button';
import type { SalesPause } from '@/components/pause-unit-button';
import { HandOverDialog } from '@/components/picket/hand-over-dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
    ModalHead,
    ModalNotice,
    ModalReason,
    OTHER_REASON,
    joinReason,
} from '@/components/ui/modal-kit';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import { shortOrderCode } from '@/lib/order-code';
import { needsAnswer } from '@/lib/refund';
import type { Refund } from '@/lib/refund';
import { cn } from '@/lib/utils';
import {
    pay as payRefund,
    reject as rejectRefund,
} from '@/routes/picket/orders/refund';
import {
    pause as pauseSales,
    resume as resumeSales,
} from '@/routes/picket/sales';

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

type PicketOrderItem = {
    id: number;
    code: string;
    order_id: number;
    buyer_name: string;
    buyer_meta?: string | null;
    seller_name: string;
    product_name: string;
    quantity: number;
    subtotal: number;
    status: { code: OrderStatus; label: string };
    status_changed_at?: string | null;
    pre_order_note?: string | null;
    buyer_note?: string | null;
    pickup_location?: string | null;
    cancel_reason?: string | null;
    payment: {
        status: { code: PaymentStatus; label: string };
        method: { code: string; label: string };
        confirmed_at: string | null;
        rejection_reason: string | null;
    };
    refund: Refund;
    created_at?: string | null;
    cancelled_at?: string | null;
};

type Props = {
    up_jurusan?: {
        id: number;
        name: string;
        sales_pause: SalesPause | null;
    } | null;
    daily_report: {
        date: string;
        total_sold: number;
        total_revenue: number;
    };
    order_items: PicketOrderItem[];
};

const PICKET_CANCEL_REASONS = [
    'Pembeli tidak datang',
    'Stok habis',
    'Pembeli minta dibatalkan',
    OTHER_REASON,
];

type FilterTab = 'active' | 'sent' | 'completed' | 'cancelled';

const nextStatus: Partial<
    Record<OrderStatus, { code: OrderStatus; shortAction: string; cta: string }>
> = {
    pending: {
        code: 'packed',
        shortAction: 'Kemas',
        cta: 'Tandai dikemas',
    },
    packed: {
        code: 'sent',
        shortAction: 'Siap diambil',
        cta: 'Tandai siap diambil',
    },
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatTime = (value?: string | null) => {
    if (!value) {
        return '--:--';
    }

    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
};

const formatDatePill = (value: string) =>
    new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    }).format(new Date(value));

const isPrepStatus = (code: OrderStatus) =>
    code === 'pending' ||
    code === 'packed' ||
    code === 'in_production' ||
    code === 'ready';

export default function PicketOrders({
    up_jurusan,
    daily_report,
    order_items,
}: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const [processingId, setProcessingId] = useState<number>();
    const [paymentProcessingId, setPaymentProcessingId] = useState<number>();
    const [cancelProcessingId, setCancelProcessingId] = useState<number>();
    const [statusError, setStatusError] = useState<string>();
    const [paymentError, setPaymentError] = useState<string>();
    const [handOverId, setHandOverId] = useState<number>();
    const handOver = order_items.find((item) => item.id === handOverId);
    const [q, setQ] = useState('');
    const [tab, setTab] = useState<FilterTab>('active');
    const [selectedId, setSelectedId] = useState<number | null>(
        order_items[0]?.id ?? null,
    );
    const [cancelReason, setCancelReason] = useState('');

    const counts = useMemo(() => {
        let active = 0;
        let sent = 0;
        let completed = 0;
        let cancelled = 0;

        for (const item of order_items) {
            if (item.status.code === 'completed') {
                completed += 1;
            } else if (item.status.code === 'cancelled') {
                cancelled += 1;
            } else if (item.status.code === 'sent') {
                sent += 1;
                active += 1;
            } else {
                active += 1;
            }
        }

        return { active, sent, completed, cancelled };
    }, [order_items]);

    const filtered = useMemo(() => {
        const keyword = q.trim().toLowerCase();

        return order_items.filter((item) => {
            const matchesTab =
                tab === 'active'
                    ? item.status.code !== 'completed' &&
                      item.status.code !== 'cancelled'
                    : item.status.code === tab;

            const matchesSearch =
                !keyword ||
                item.code.toLowerCase().includes(keyword) ||
                shortOrderCode(item.code).toLowerCase().includes(keyword) ||
                item.product_name.toLowerCase().includes(keyword) ||
                item.buyer_name.toLowerCase().includes(keyword) ||
                item.seller_name.toLowerCase().includes(keyword);

            return matchesTab && matchesSearch;
        });
    }, [order_items, q, tab]);

    const prepItems = useMemo(
        () =>
            tab === 'active'
                ? filtered.filter((item) => isPrepStatus(item.status.code))
                : [],
        [filtered, tab],
    );

    const readyItems = useMemo(
        () =>
            tab === 'active'
                ? filtered.filter((item) => item.status.code === 'sent')
                : [],
        [filtered, tab],
    );

    const selected = useMemo(() => {
        if (filtered.length === 0) {
            return order_items.find((item) => item.id === selectedId) ?? null;
        }

        return (
            filtered.find((item) => item.id === selectedId) ??
            (tab === 'active'
                ? (prepItems[0] ?? readyItems[0] ?? filtered[0])
                : filtered[0])
        );
    }, [filtered, order_items, prepItems, readyItems, selectedId, tab]);

    const advanceStatus = (item: PicketOrderItem) => {
        const target = nextStatus[item.status.code];

        if (!target) {
            return;
        }

        setStatusError(undefined);
        router.put(
            `/picket/orders/${item.id}/status`,
            { status: target.code },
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

    const cancelOrderItem = (item: PicketOrderItem) => {
        setStatusError(undefined);
        router.post(
            `/picket/orders/${item.id}/cancel`,
            {
                cancel_reason: cancelReason.trim() || undefined,
            },
            {
                preserveScroll: true,
                onStart: () => setCancelProcessingId(item.id),
                onFinish: () => {
                    setCancelProcessingId(undefined);
                    setCancelReason('');
                },
                onError: (errors) =>
                    setStatusError(errors.cancel_reason || errors.order),
            },
        );
    };

    const renderRow = (item: PicketOrderItem) => {
        const isSelected = selected?.id === item.id;
        const isUnpaid = item.payment.status.code !== 'paid';
        const isTerminal =
            item.status.code === 'completed' ||
            item.status.code === 'cancelled';
        const nextAction = nextStatus[item.status.code];
        const isBusy =
            processingId === item.id || paymentProcessingId === item.id;

        return (
            <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedId(item.id)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setSelectedId(item.id);
                    }
                }}
                className={cn(
                    'flex w-full cursor-pointer flex-col gap-2 rounded-[24px] px-4 py-3 text-left transition md:grid md:grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)_88px_56px_124px] md:items-center md:gap-2.5 md:rounded-full md:py-2',
                    isSelected
                        ? 'bg-[#F5F7FF] ring-[1.5px] ring-brand'
                        : 'bg-[#F8FAFC] hover:bg-canvas',
                )}
            >
                <span className="truncate text-[13px] font-extrabold text-ink tabular-nums">
                    {shortOrderCode(item.code)}
                </span>
                <span className="truncate text-[13px] font-semibold text-ink">
                    {item.buyer_name}
                    {item.buyer_meta ? (
                        <span className="font-medium text-subtle">
                            {' '}
                            · {item.buyer_meta}
                        </span>
                    ) : null}
                </span>
                <span className="truncate text-[13px] font-medium text-subtle">
                    {item.product_name} ×{item.quantity}
                </span>
                <span className="text-[13px] font-bold text-ink tabular-nums">
                    {formatRupiah(item.subtotal)}
                </span>
                <span className="text-[13px] font-medium text-subtle tabular-nums">
                    {formatTime(item.created_at)}
                </span>
                <div className="flex md:justify-end">
                    {needsAnswer(item.refund) ? (
                        <span className="inline-flex h-8 items-center justify-center rounded-full bg-[#FEF3C7] px-3 text-xs font-bold text-[#92400E]">
                            Uang kembali
                        </span>
                    ) : !isTerminal && isUnpaid ? (
                        <button
                            type="button"
                            disabled={isBusy}
                            onClick={(event) => {
                                event.stopPropagation();
                                setHandOverId(item.id);
                            }}
                            className="inline-flex h-8 items-center justify-center gap-1 rounded-full bg-[#DCFCE7] px-3 text-xs font-bold text-[#15803D] transition hover:bg-[#BBF7D0] disabled:opacity-50"
                        >
                            {paymentProcessingId === item.id && (
                                <Loader2 className="size-3 animate-spin" />
                            )}
                            Tandai lunas
                        </button>
                    ) : nextAction ? (
                        <button
                            type="button"
                            disabled={isBusy}
                            onClick={(event) => {
                                event.stopPropagation();
                                advanceStatus(item);
                            }}
                            className="inline-flex h-8 items-center justify-center gap-1 rounded-full bg-ink px-3.5 text-xs font-bold text-white transition hover:bg-ink/90 disabled:opacity-50"
                        >
                            {processingId === item.id && (
                                <Loader2 className="size-3 animate-spin" />
                            )}
                            {nextAction.shortAction}
                        </button>
                    ) : item.status.code === 'sent' ? (
                        <span className="inline-flex h-8 items-center justify-center rounded-full bg-brand-soft px-3 text-xs font-bold text-[#4338CA]">
                            Menunggu pembeli
                        </span>
                    ) : (
                        <OrderStatusPill
                            code={item.status.code}
                            label={item.status.label}
                        />
                    )}
                </div>
            </div>
        );
    };

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <Head title="Pesanan Titipan UP" />

            <WorkspaceHeader
                title="Pesanan"
                description="Pesanan online untuk disiapkan dan diserahkan di konter UP"
                actions={
                    <>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink">
                            <Store className="size-4" aria-hidden="true" />
                            {up_jurusan?.name ?? 'UP Jurusan'}
                        </span>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-semibold text-ink">
                            <Calendar className="size-4" aria-hidden="true" />
                            {formatDatePill(daily_report.date)}
                        </span>
                        <PauseUnitButton
                            pause={up_jurusan?.sales_pause ?? null}
                            openOrders={
                                order_items.filter(
                                    ({ status }) =>
                                        !['completed', 'cancelled'].includes(
                                            status.code,
                                        ),
                                ).length
                            }
                            pauseUrl={pauseSales().url}
                            resumeUrl={resumeSales().url}
                        />
                    </>
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={flash.error || statusError || paymentError}
            />

            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
                {/* Kolom kiri: Daftar Pesanan */}
                <section className="flex min-w-0 flex-col gap-3.5 rounded-[32px] bg-white p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-1.5">
                            {(
                                [
                                    {
                                        key: 'active',
                                        label: 'Aktif',
                                        count: counts.active,
                                    },
                                    {
                                        key: 'sent',
                                        label: 'Siap diambil',
                                        count: counts.sent,
                                    },
                                    {
                                        key: 'completed',
                                        label: 'Selesai',
                                        count: counts.completed,
                                    },
                                    {
                                        key: 'cancelled',
                                        label: 'Dibatalkan',
                                        count: counts.cancelled,
                                    },
                                ] as const
                            ).map((t) => {
                                const isActive = tab === t.key;

                                return (
                                    <button
                                        key={t.key}
                                        type="button"
                                        onClick={() => setTab(t.key)}
                                        className={cn(
                                            'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition-colors',
                                            isActive
                                                ? 'bg-ink text-white'
                                                : 'bg-canvas text-ink hover:bg-line',
                                        )}
                                    >
                                        <span>{t.label}</span>
                                        <span className="tabular-nums opacity-80">
                                            {t.count}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="relative w-full sm:w-52">
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-subtle"
                                aria-hidden="true"
                            />
                            <input
                                type="search"
                                value={q}
                                onChange={(event) => setQ(event.target.value)}
                                placeholder="Kode atau pembeli"
                                aria-label="Cari pesanan"
                                className="h-8 w-full rounded-full bg-canvas pr-8 pl-8 text-xs font-semibold text-ink placeholder:font-medium placeholder:text-subtle focus:ring-2 focus:ring-brand focus:outline-none"
                            />
                            {q && (
                                <button
                                    type="button"
                                    onClick={() => setQ('')}
                                    aria-label="Hapus pencarian"
                                    className="absolute top-1/2 right-2 -translate-y-1/2 text-subtle hover:text-ink"
                                >
                                    <X className="size-3.5" />
                                </button>
                            )}
                        </div>
                    </div>

                    {order_items.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-14 text-center">
                            <ClipboardList
                                className="size-6 text-subtle"
                                aria-hidden="true"
                            />
                            <p className="mt-2 text-sm font-bold text-ink">
                                Belum ada pesanan titipan UP
                            </p>
                            <p className="mt-1 text-xs font-medium text-subtle">
                                Pesanan muncul setelah pembeli checkout produk
                                di UP Jurusan ini.
                            </p>
                        </div>
                    ) : filtered.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-14 text-center">
                            <Search
                                className="size-6 text-subtle"
                                aria-hidden="true"
                            />
                            <p className="mt-2 text-sm font-bold text-ink">
                                Tidak ada pesanan ditemukan
                            </p>
                            <p className="mt-1 text-xs font-medium text-subtle">
                                Coba ubah tab status atau kata kunci pencarian.
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setQ('');
                                    setTab('active');
                                }}
                                className="mt-4 inline-flex h-8 items-center rounded-full bg-ink px-4 text-xs font-bold text-white"
                            >
                                Reset filter
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            <div className="hidden grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)_88px_56px_124px] items-center gap-2.5 px-4 py-1 text-[11px] font-bold tracking-wider text-[#94A3B8] uppercase md:grid">
                                <span>KODE</span>
                                <span>PEMBELI</span>
                                <span>ITEM</span>
                                <span>TOTAL</span>
                                <span>WAKTU</span>
                                <span className="text-right">AKSI</span>
                            </div>

                            {tab === 'active' ? (
                                <>
                                    {prepItems.map(renderRow)}
                                    {readyItems.length > 0 && (
                                        <>
                                            <p className="px-4 pt-3 pb-1 text-[11px] font-bold tracking-wider text-[#94A3B8] uppercase">
                                                SIAP DIAMBIL
                                            </p>
                                            {readyItems.map(renderRow)}
                                        </>
                                    )}
                                </>
                            ) : (
                                filtered.map(renderRow)
                            )}
                        </div>
                    )}
                </section>

                {/* Kolom kanan: Detail Pesanan */}
                <aside className="flex flex-col gap-5 rounded-[32px] bg-white p-6 xl:sticky xl:top-5">
                    {!selected ? (
                        <div className="flex flex-col items-center justify-center py-14 text-center">
                            <ClipboardList
                                className="size-6 text-subtle"
                                aria-hidden="true"
                            />
                            <p className="mt-3 text-sm font-bold text-ink">
                                Pilih pesanan untuk melihat detail
                            </p>
                            <p className="mt-1 text-xs font-medium text-subtle">
                                Klik salah satu baris pesanan di sebelah kiri.
                            </p>
                        </div>
                    ) : (
                        <OrderDetailPanel
                            item={selected}
                            processing={processingId === selected.id}
                            paymentProcessing={
                                paymentProcessingId === selected.id
                            }
                            cancelProcessing={
                                cancelProcessingId === selected.id
                            }
                            cancelReason={cancelReason}
                            setCancelReason={setCancelReason}
                            onApprovePayment={() => setHandOverId(selected.id)}
                            onAdvanceStatus={() => advanceStatus(selected)}
                            onCancel={() => cancelOrderItem(selected)}
                        />
                    )}
                </aside>
            </div>

            {handOver && (
                <HandOverDialog
                    order={handOver}
                    open
                    onOpenChange={(open) => !open && setHandOverId(undefined)}
                    onConfirm={() => {
                        setHandOverId(undefined);
                        approvePayment(handOver);
                    }}
                />
            )}
        </WorkspacePage>
    );
}

function OrderDetailPanel({
    item,
    processing,
    paymentProcessing,
    cancelProcessing,
    cancelReason,
    setCancelReason,
    onApprovePayment,
    onAdvanceStatus,
    onCancel,
}: {
    item: PicketOrderItem;
    processing: boolean;
    paymentProcessing: boolean;
    cancelProcessing: boolean;
    cancelReason: string;
    setCancelReason: (value: string) => void;
    onApprovePayment: () => void;
    onAdvanceStatus: () => void;
    onCancel: () => void;
}) {
    const [reasonChoice, setReasonChoice] = useState(PICKET_CANCEL_REASONS[0]);
    const [reasonNote, setReasonNote] = useState('');
    const isUnpaid = item.payment.status.code !== 'paid';
    const isTerminal =
        item.status.code === 'completed' || item.status.code === 'cancelled';
    const nextAction = nextStatus[item.status.code];
    const noteText =
        item.buyer_note || item.pre_order_note || item.pickup_location;

    const timelineStep =
        item.status.code === 'completed'
            ? 4
            : item.status.code === 'sent'
              ? 3
              : item.status.code === 'packed' ||
                  item.status.code === 'in_production' ||
                  item.status.code === 'ready'
                ? 2
                : 1;

    const steps = [
        {
            label: 'Pesanan masuk',
            time: formatTime(item.created_at),
            done: timelineStep >= 1,
            current: timelineStep === 1 && item.status.code !== 'cancelled',
        },
        {
            label: 'Diproses',
            time:
                timelineStep === 2
                    ? 'sekarang'
                    : timelineStep > 2
                      ? 'selesai'
                      : '',
            done: timelineStep >= 2,
            current: timelineStep === 2 && item.status.code !== 'cancelled',
        },
        {
            label: 'Siap diambil',
            time:
                timelineStep === 3
                    ? 'menunggu pembeli'
                    : timelineStep > 3
                      ? 'selesai'
                      : '',
            done: timelineStep >= 3,
            current: timelineStep === 3 && item.status.code !== 'cancelled',
        },
        {
            label: 'Selesai & lunas',
            time: timelineStep === 4 ? formatTime(item.status_changed_at) : '',
            done: timelineStep >= 4,
            current: false,
        },
    ];

    return (
        <>
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="font-heading text-2xl leading-tight font-extrabold tracking-[-0.02em] text-ink tabular-nums">
                        {shortOrderCode(item.code)}
                    </h2>
                    <p className="mt-1 truncate text-xs font-medium text-subtle">
                        {item.buyer_name}
                        {item.buyer_meta ? ` · ${item.buyer_meta}` : ''} · masuk{' '}
                        {formatTime(item.created_at)}
                    </p>
                </div>
                <OrderStatusPill
                    code={item.status.code}
                    label={item.status.label}
                />
            </div>

            <div className="flex flex-col gap-3 rounded-[24px] bg-[#F8FAFC] p-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-ink">
                            {item.product_name}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-subtle">
                            {item.seller_name}
                        </p>
                    </div>
                    <div className="shrink-0 text-right">
                        <p className="text-xs font-semibold text-subtle tabular-nums">
                            ×{item.quantity}
                        </p>
                        <p className="text-sm font-bold text-ink tabular-nums">
                            {formatRupiah(item.subtotal)}
                        </p>
                    </div>
                </div>
            </div>

            <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-semibold text-subtle">
                        {item.payment.method.label}
                    </span>
                    <span
                        className={cn(
                            'inline-flex w-fit items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                            item.payment.status.code === 'paid'
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : item.payment.status.code === 'refunded'
                                  ? 'bg-[#F1F5F9] text-[#334155]'
                                  : 'bg-[#FEF3C7] text-[#92400E]',
                        )}
                    >
                        {item.payment.status.label}
                    </span>
                </div>
                <span className="font-heading text-[22px] font-extrabold text-ink tabular-nums">
                    {formatRupiah(item.subtotal)}
                </span>
            </div>

            {noteText && (
                <div className="flex items-center gap-2 rounded-[16px] bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#92400E]">
                    <StickyNote
                        className="size-3.5 shrink-0 text-[#B45309]"
                        aria-hidden="true"
                    />
                    <span>{noteText}</span>
                </div>
            )}

            {item.status.code === 'cancelled' && item.cancel_reason && (
                <div className="rounded-[16px] bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]">
                    Alasan pembatalan: {item.cancel_reason}
                </div>
            )}

            <div className="flex flex-col gap-3">
                <p className="text-[13px] font-bold text-ink">Progres</p>
                <div className="flex flex-col gap-2.5">
                    {steps.map((s) => (
                        <div
                            key={s.label}
                            className="flex items-center justify-between gap-3 text-[13px]"
                        >
                            <div className="flex items-center gap-2.5">
                                <span
                                    className={cn(
                                        'flex size-[22px] shrink-0 items-center justify-center rounded-full',
                                        s.current
                                            ? 'bg-brand text-white'
                                            : s.done
                                              ? 'bg-ink text-white'
                                              : 'bg-canvas text-subtle',
                                    )}
                                >
                                    {s.current ? (
                                        <span className="size-2 rounded-full bg-white" />
                                    ) : s.done ? (
                                        <Check
                                            className="size-3"
                                            aria-hidden="true"
                                        />
                                    ) : (
                                        <span className="size-2 rounded-full bg-[#CBD5E1]" />
                                    )}
                                </span>
                                <span
                                    className={cn(
                                        'font-semibold',
                                        s.done || s.current
                                            ? 'text-ink'
                                            : 'text-subtle',
                                    )}
                                >
                                    {s.label}
                                </span>
                            </div>
                            {s.time && (
                                <span className="text-xs font-medium text-subtle tabular-nums">
                                    {s.time}
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            </div>

            <SellerRefundPanel
                refund={item.refund}
                buyer={item.buyer_name}
                product={`${item.product_name} ×${item.quantity}`}
                payForm={payRefund.form(item.id)}
                rejectForm={rejectRefund.form(item.id)}
            />

            {!isTerminal && (
                <div className="flex items-center gap-2.5 pt-2">
                    {isUnpaid && (
                        <AlertDialog
                            onOpenChange={(open) => {
                                if (open) {
                                    setReasonChoice(PICKET_CANCEL_REASONS[0]);
                                    setReasonNote('');
                                    setCancelReason(PICKET_CANCEL_REASONS[0]);
                                }
                            }}
                        >
                            <AlertDialogTrigger asChild>
                                <button
                                    type="button"
                                    disabled={
                                        cancelProcessing ||
                                        processing ||
                                        paymentProcessing
                                    }
                                    className="inline-flex h-[46px] shrink-0 items-center justify-center rounded-full bg-[#FEE2E2] px-5 text-sm font-bold text-[#B91C1C] transition hover:bg-[#FECACA] disabled:opacity-50"
                                >
                                    Batalkan
                                </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <ModalHead icon={CircleX} tone="danger">
                                    <AlertDialogTitle>
                                        Batalkan pesanan{' '}
                                        {shortOrderCode(item.code)}?
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                        {[
                                            item.buyer_name,
                                            item.buyer_meta,
                                            formatRupiah(item.subtotal),
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </AlertDialogDescription>
                                </ModalHead>
                                <ModalReason
                                    name={`picket-cancel-${item.id}`}
                                    label="Alasan (ditampilkan ke pembeli)"
                                    reasons={PICKET_CANCEL_REASONS}
                                    reason={reasonChoice}
                                    onReason={(value) => {
                                        setReasonChoice(value);
                                        setCancelReason(
                                            joinReason(value, reasonNote),
                                        );
                                    }}
                                    message={reasonNote}
                                    onMessage={
                                        reasonChoice === OTHER_REASON
                                            ? (value) => {
                                                  setReasonNote(value);
                                                  setCancelReason(
                                                      joinReason(
                                                          reasonChoice,
                                                          value,
                                                      ),
                                                  );
                                              }
                                            : undefined
                                    }
                                    messageLabel="Catatan untuk pembeli"
                                    messagePlaceholder="Contoh: barang rusak saat diterima"
                                />
                                <ModalNotice icon={Info}>
                                    {item.product_name} dibatalkan dan stoknya
                                    kembali ke etalase UP.
                                </ModalNotice>
                                <AlertDialogFooter>
                                    <AlertDialogCancel asChild>
                                        <Button type="button" variant="outline">
                                            Tetap proses
                                        </Button>
                                    </AlertDialogCancel>
                                    <AlertDialogAction asChild>
                                        <Button
                                            type="button"
                                            variant="destructive"
                                            onClick={onCancel}
                                            disabled={
                                                cancelReason.trim() === ''
                                            }
                                        >
                                            <X
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            Batalkan pesanan
                                        </Button>
                                    </AlertDialogAction>
                                </AlertDialogFooter>
                            </AlertDialogContent>
                        </AlertDialog>
                    )}

                    {isUnpaid ? (
                        <button
                            type="button"
                            disabled={paymentProcessing || cancelProcessing}
                            onClick={onApprovePayment}
                            className="inline-flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-bold text-white transition hover:bg-ink/90 disabled:opacity-50"
                        >
                            {paymentProcessing ? (
                                <Loader2 className="size-4 animate-spin" />
                            ) : (
                                <CheckCircle2
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            {paymentProcessing
                                ? 'Memproses...'
                                : 'Tandai lunas'}
                        </button>
                    ) : nextAction ? (
                        <button
                            type="button"
                            disabled={processing || cancelProcessing}
                            onClick={onAdvanceStatus}
                            className="inline-flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-ink px-4 text-sm font-bold text-white transition hover:bg-ink/90 disabled:opacity-50"
                        >
                            {processing && (
                                <Loader2 className="size-4 animate-spin" />
                            )}
                            {processing ? 'Memproses...' : nextAction.cta}
                        </button>
                    ) : (
                        <div className="inline-flex h-[46px] flex-1 items-center justify-center rounded-full bg-brand-soft px-4 text-xs font-bold text-[#4338CA]">
                            Menunggu konfirmasi pembeli
                        </div>
                    )}
                </div>
            )}
        </>
    );
}

function OrderStatusPill({
    code,
    label,
}: {
    code: OrderStatus;
    label: string;
}) {
    if (code === 'completed') {
        return (
            <span className="inline-flex shrink-0 items-center rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#15803D]">
                {label}
            </span>
        );
    }

    if (code === 'cancelled') {
        return (
            <span className="inline-flex shrink-0 items-center rounded-full bg-[#FEE2E2] px-3 py-1 text-xs font-bold text-[#B91C1C]">
                {label}
            </span>
        );
    }

    return (
        <span className="inline-flex shrink-0 items-center rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-[#4338CA]">
            {label}
        </span>
    );
}

PicketOrders.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: '/picket/orders' }],
};
