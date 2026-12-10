import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Bell,
    Check,
    CircleX,
    Download,
    ExternalLink,
    Info,
    MessageCircle,
    PackageCheck,
    Printer,
    Search,
    ShoppingCart,
    TriangleAlert,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { OrderChatDialog } from '@/components/chat/order-chat-dialog';
import {
    EXCEL_OR_CSV,
    ExportDialog,
    downloadFile,
} from '@/components/export-dialog';
import type { ExportSection } from '@/components/export-dialog';
import { SellerRefundPanel } from '@/components/orders/seller-refund-panel';
import { PrintSlipsDialog } from '@/components/seller/print-slips-dialog';
import type { PickupSlip } from '@/components/seller/print-slips-dialog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    ModalHead,
    ModalNotice,
    ModalReason,
    joinReason,
} from '@/components/ui/modal-kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import { shortOrderCode } from '@/lib/order-code';
import { needsAnswer } from '@/lib/refund';
import type { Refund } from '@/lib/refund';
import { cn } from '@/lib/utils';
import {
    cancel as ordersCancel,
    exportMethod as ordersExport,
    index as ordersIndex,
    show as ordersShow,
    updateStatus,
} from '@/routes/seller/orders';
import { approve as approvePaymentRoute } from '@/routes/seller/orders/payment';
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

type SellerOrderItem = {
    id: number;
    source: 'online' | 'offline';
    code?: string;
    detail_url?: string;
    order_id: number | string;
    buyer: {
        id: number | null;
        name: string;
        class: string | null;
        order_count: number | null;
    };
    product: { id: number; name: string; slug: string; stock: number | null };
    pickup: { method: string; location: string | null };
    managed_by_up_jurusan: boolean;
    is_pre_order: boolean;
    pre_order_estimate_days: number | null;
    pre_order_deadline: string | null;
    pre_order_min_quantity: number | null;
    pre_order_note: string | null;
    product_name: string;
    variant_name?: string | null;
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
    refund?: Refund;
    payment_confirmed_at: string | null;
    created_at: string;
    updated_at: string | null;
    cancelled_at: string | null;
};

type PageLink = { url: string | null; label: string; active: boolean };

type SellerOrdersProps = {
    orderItems: {
        data: SellerOrderItem[];
        current_page: number;
        last_page: number;
        from: number | null;
        to: number | null;
        total: number;
        links: PageLink[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    statusCounts: Record<'all' | OrderStatus, number>;
    today: { orders: number; revenue: number };
    filters: { q: string; status: string };
    slips?: SellerOrderItem[];
};

const LOW_STOCK_THRESHOLD = 5;

const STATUS_TABS: { value: '' | OrderStatus; label: string }[] = [
    { value: '', label: 'Semua' },
    { value: 'pending', label: 'Menunggu' },
    { value: 'in_production', label: 'Diproduksi' },
    { value: 'ready', label: 'Siap' },
    { value: 'packed', label: 'Dikemas' },
    { value: 'sent', label: 'Dikirim' },
    { value: 'completed', label: 'Selesai' },
    { value: 'cancelled', label: 'Dibatalkan' },
];

const STATUS_TAG: Record<OrderStatus, string> = {
    pending: 'bg-[#FEF3C7] text-[#B45309]',
    in_production: 'bg-brand-soft text-[#4338CA]',
    packed: 'bg-brand-soft text-[#4338CA]',
    ready: 'bg-[#DBEAFE] text-[#1D4ED8]',
    sent: 'bg-[#DBEAFE] text-[#1D4ED8]',
    completed: 'bg-[#DCFCE7] text-[#15803D]',
    cancelled: 'bg-[#FEE2E2] text-[#B91C1C]',
};

const nextStatus: Partial<
    Record<OrderStatus, { code: OrderStatus; action: string }>
> = {
    pending: { code: 'packed', action: 'Tandai dikemas' },
    in_production: { code: 'ready', action: 'Tandai siap' },
    ready: { code: 'sent', action: 'Tandai dikirim' },
    packed: { code: 'sent', action: 'Tandai dikirim' },
};

function nextActionFor(item: SellerOrderItem) {
    if (item.source === 'offline' || item.managed_by_up_jurusan) {
        return null;
    }

    if (item.is_pre_order && item.status.code === 'pending') {
        return { code: 'in_production' as const, action: 'Mulai produksi' };
    }

    return nextStatus[item.status.code] ?? null;
}

function needsPaymentApproval(item: SellerOrderItem) {
    return (
        item.source === 'online' &&
        !item.managed_by_up_jurusan &&
        item.payment.status.code !== 'paid' &&
        item.status.code !== 'cancelled' &&
        item.status.code !== 'completed'
    );
}

function canCancel(item: SellerOrderItem) {
    return needsPaymentApproval(item);
}

const rupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`;

function shortRupiah(value: number): string {
    if (value >= 1_000_000) {
        return `Rp ${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} jt`;
    }

    if (value >= 1_000) {
        return `Rp ${(value / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} rb`;
    }

    return rupiah(value);
}

const clock = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
          }).format(new Date(value))
        : '—';

const EXPORT_SECTIONS: ExportSection[] = [
    {
        key: 'period',
        label: 'Periode',
        type: 'pill',
        initial: 'week',
        options: [
            { value: 'today', label: 'Hari ini' },
            { value: 'week', label: 'Minggu ini' },
            { value: 'month', label: 'Bulan ini' },
        ],
    },
    {
        key: 'detail',
        label: 'Tingkat detail',
        type: 'choice',
        options: [
            { value: 'order', label: 'Satu baris per pesanan' },
            { value: 'item', label: 'Satu baris per barang' },
        ],
    },
    EXCEL_OR_CSV,
];

const SELLER_CANCEL_REASONS = [
    'Stok habis',
    'Toko tutup lebih awal',
    'Pembeli minta dibatalkan',
    'Lainnya',
];

const orderCode = (item: SellerOrderItem) => item.code ?? `#${item.order_id}`;

function shortCode(item: SellerOrderItem) {
    return shortOrderCode(orderCode(item));
}

function pickupLabel(item: SellerOrderItem) {
    if (item.pickup.method === 'pos') {
        return 'Kasir POS';
    }

    return item.pickup.method === 'delivery' ? 'Diantar' : 'Ambil sendiri';
}

function initials(name: string) {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('');
}

function detailHref(item: SellerOrderItem) {
    return item.source === 'online'
        ? ordersShow(item.id).url
        : (item.detail_url ?? '#');
}

function toSlip(item: SellerOrderItem): PickupSlip {
    return {
        code: shortCode(item),
        buyer:
            item.buyer.name +
            (item.buyer.class ? ` · ${item.buyer.class}` : ''),
        items: [`${itemName(item)} ×${item.quantity}`],
        pickup:
            pickupLabel(item) +
            (item.pickup.location ? ` · ${item.pickup.location}` : ''),
        note: item.pre_order_note,
        total: `${rupiah(item.subtotal)} · ${item.payment.status.label}`,
    };
}

function itemName(item: SellerOrderItem): string {
    return item.variant_name
        ? `${item.product_name} · ${item.variant_name}`
        : item.product_name;
}

export default function SellerOrdersIndex({
    orderItems,
    statusCounts,
    today,
    filters,
    slips,
}: SellerOrdersProps) {
    const { flash, auth } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
        auth: { user: { id: number } };
    };
    const [q, setQ] = useState(filters.q ?? '');
    const [searchOpen, setSearchOpen] = useState(Boolean(filters.q));
    const searchRef = useRef<HTMLInputElement>(null);
    const panelRef = useRef<HTMLElement>(null);
    const [selectedKey, setSelectedKey] = useState<string>();
    const [processing, setProcessing] = useState(false);
    const [actionError, setActionError] = useState<string>();
    const [isFiltering, setIsFiltering] = useState(false);
    const [chatOpen, setChatOpen] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [slipsOpen, setSlipsOpen] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
    const [cancelReason, setCancelReason] = useState(SELLER_CANCEL_REASONS[0]);
    const [cancelMessage, setCancelMessage] = useState('');
    const activeStatus = (filters.status ?? '') as '' | OrderStatus;

    const keyOf = (item: SellerOrderItem) => `${item.source}-${item.id}`;
    const selected =
        orderItems.data.find((item) => keyOf(item) === selectedKey) ??
        orderItems.data[0] ??
        null;

    useEffect(() => {
        if (searchOpen) {
            searchRef.current?.focus();
        }
    }, [searchOpen]);

    const visit = (next: { q?: string; status?: string }) => {
        const params = { q, status: activeStatus, ...next };
        setIsFiltering(true);
        router.get(
            ordersIndex(),
            Object.fromEntries(
                Object.entries(params).filter(([, value]) => value),
            ),
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onFinish: () => setIsFiltering(false),
            },
        );
    };

    const select = (item: SellerOrderItem) => {
        setSelectedKey(keyOf(item));
        setActionError(undefined);

        if (window.matchMedia('(max-width: 1279px)').matches) {
            requestAnimationFrame(() =>
                panelRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                }),
            );
        }
    };

    const requestOptions = {
        preserveScroll: true,
        onStart: () => setProcessing(true),
        onFinish: () => setProcessing(false),
        onError: (errors: Record<string, string>) =>
            setActionError(
                errors.status ??
                    errors.payment ??
                    errors.cancel_reason ??
                    Object.values(errors)[0],
            ),
    };

    const runPrimary = (item: SellerOrderItem) => {
        setActionError(undefined);

        if (needsPaymentApproval(item)) {
            router.post(approvePaymentRoute(item.id), {}, requestOptions);

            return;
        }

        const action = nextActionFor(item);

        if (action) {
            router.put(
                updateStatus(item.id),
                { status: action.code },
                requestOptions,
            );
        }
    };

    const confirmCancel = () => {
        if (!selected) {
            return;
        }

        router.post(
            ordersCancel(selected.id),
            { cancel_reason: joinReason(cancelReason, cancelMessage) },
            {
                ...requestOptions,
                onSuccess: () => setCancelOpen(false),
            },
        );
    };

    const isEmpty = !isFiltering && orderItems.data.length === 0;
    const tabs = STATUS_TABS.filter(
        (tab) =>
            tab.value === '' ||
            !['in_production', 'ready'].includes(tab.value) ||
            statusCounts[tab.value] > 0 ||
            activeStatus === tab.value,
    );
    const pageLinks = orderItems.links.slice(1, -1);

    return (
        <WorkspacePage className="space-y-[18px]">
            <Head title="Pesanan Seller" />

            <WorkspaceHeader
                title="Pesanan"
                description={`Hari ini · ${today.orders} pesanan · ${shortRupiah(today.revenue)} masuk`}
                actions={
                    <>
                        {searchOpen ? (
                            <form
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    visit({ q });
                                }}
                                className="relative"
                            >
                                <Search
                                    className="pointer-events-none absolute top-1/2 left-[18px] size-4 -translate-y-1/2 text-ink"
                                    aria-hidden="true"
                                />
                                <input
                                    ref={searchRef}
                                    value={q}
                                    onChange={(event) =>
                                        setQ(event.target.value)
                                    }
                                    type="search"
                                    placeholder="Kode, pembeli, produk…"
                                    aria-label="Cari pesanan"
                                    className="h-11 w-60 rounded-full border border-transparent bg-white pr-10 pl-11 text-[13px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-[#94A3B8] focus-visible:border-brand"
                                />
                                <button
                                    type="button"
                                    aria-label="Tutup pencarian"
                                    onClick={() => {
                                        setSearchOpen(false);

                                        if (filters.q) {
                                            setQ('');
                                            visit({ q: '' });
                                        }
                                    }}
                                    className="absolute top-1/2 right-3 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-subtle hover:bg-canvas hover:text-ink"
                                >
                                    <X
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                </button>
                            </form>
                        ) : (
                            <HeaderPill
                                icon={Search}
                                onClick={() => setSearchOpen(true)}
                            >
                                Cari pesanan
                            </HeaderPill>
                        )}
                        <HeaderPill
                            icon={Download}
                            onClick={() => setExportOpen(true)}
                        >
                            Export
                        </HeaderPill>
                        <button
                            type="button"
                            onClick={() => setSlipsOpen(true)}
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-[18px] text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50"
                        >
                            <Printer className="size-4" aria-hidden="true" />
                            Cetak slip
                        </button>
                    </>
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={actionError || flash.error}
            />

            <div
                className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
                role="group"
                aria-label="Filter status pesanan"
            >
                {tabs.map((tab) => {
                    const active = activeStatus === tab.value;
                    const count = statusCounts[tab.value || 'all'] ?? 0;

                    return (
                        <button
                            key={tab.label}
                            type="button"
                            aria-pressed={active}
                            onClick={() => visit({ status: tab.value })}
                            className={cn(
                                'inline-flex shrink-0 items-center gap-2 rounded-full py-[9px] pr-3.5 pl-4 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                active
                                    ? 'bg-ink text-white'
                                    : 'bg-white text-ink hover:bg-white/70',
                            )}
                        >
                            {tab.label}
                            <span
                                className={cn(
                                    'rounded-full px-2 py-px text-[11px] font-bold tabular-nums',
                                    active
                                        ? 'bg-white/15 text-white'
                                        : 'bg-canvas text-subtle',
                                )}
                            >
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>

            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
                <section
                    aria-label="Daftar pesanan"
                    className="flex min-w-0 flex-col gap-2 rounded-[32px] bg-white p-4"
                >
                    <div className="hidden gap-3 px-4 py-1.5 text-[11px] font-bold tracking-[0.5px] text-subtle uppercase lg:flex">
                        <span className="w-[84px]">Pesanan</span>
                        <span className="w-[130px]">Pembeli</span>
                        <span className="min-w-0 flex-1">Item</span>
                        <span className="w-24">Ambil</span>
                        <span className="w-[92px]">Total</span>
                        <span className="w-[100px]">Status</span>
                    </div>

                    {isFiltering ? (
                        Array.from({ length: 6 }).map((_, idx) => (
                            <Skeleton
                                key={`skeleton-${idx}`}
                                className="h-14 w-full rounded-full"
                            />
                        ))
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
                        orderItems.data.map((item) => (
                            <OrderRow
                                key={keyOf(item)}
                                item={item}
                                active={
                                    selected !== null &&
                                    keyOf(selected) === keyOf(item)
                                }
                                onSelect={() => select(item)}
                            />
                        ))
                    )}

                    {orderItems.last_page > 1 && (
                        <nav
                            aria-label="Halaman pesanan"
                            className="flex items-center justify-center gap-2 pt-3"
                        >
                            <PagerLink
                                url={orderItems.prev_page_url}
                                label="‹"
                                ariaLabel="Halaman sebelumnya"
                            />
                            {pageLinks.map((link, index) => (
                                <PagerLink
                                    key={`${link.label}-${index}`}
                                    url={link.url}
                                    label={link.label}
                                    active={link.active}
                                    ariaLabel={
                                        /^\d+$/.test(link.label)
                                            ? `Halaman ${link.label}`
                                            : undefined
                                    }
                                />
                            ))}
                            <PagerLink
                                url={orderItems.next_page_url}
                                label="›"
                                ariaLabel="Halaman berikutnya"
                            />
                        </nav>
                    )}
                </section>

                {selected && (
                    <OrderDetailPanel
                        ref={panelRef}
                        item={selected}
                        processing={processing}
                        onPrimary={() => runPrimary(selected)}
                        onCancel={() => setCancelOpen(true)}
                        onChat={() => setChatOpen(true)}
                    />
                )}
            </div>

            {selected && selected.source === 'online' && (
                <OrderChatDialog
                    open={chatOpen}
                    onOpenChange={setChatOpen}
                    target={{
                        orderId: Number(selected.order_id),
                        orderCode: orderCode(selected),
                        sellerId: auth.user.id,
                        counterpartName: selected.buyer.name,
                        counterpartRole: 'Pembeli',
                    }}
                />
            )}

            <PrintSlipsDialog
                open={slipsOpen}
                onOpenChange={setSlipsOpen}
                selected={selected ? toSlip(selected) : null}
                pending={slips?.map(toSlip)}
            />

            <ExportDialog
                open={exportOpen}
                onOpenChange={setExportOpen}
                title="Ekspor pesanan"
                description="Data pesanan untuk pembukuan"
                sections={EXPORT_SECTIONS}
                submitLabel="Ekspor pesanan"
                onExport={(values) =>
                    downloadFile(
                        ordersExport.url({
                            query: {
                                period: values.period[0],
                                detail: values.detail[0],
                                format: values.format[0],
                            },
                        }),
                    )
                }
            />

            <Dialog
                open={cancelOpen}
                onOpenChange={(open) => !processing && setCancelOpen(open)}
            >
                <DialogContent showCloseButton={!processing}>
                    <ModalHead icon={CircleX} tone="danger">
                        <DialogTitle>
                            Batalkan pesanan{' '}
                            {selected ? shortCode(selected) : ''}?
                        </DialogTitle>
                        <DialogDescription>
                            {selected
                                ? `${selected.buyer.name} · ${itemName(selected)} ×${selected.quantity} · ${rupiah(selected.subtotal)}`
                                : ''}
                        </DialogDescription>
                    </ModalHead>
                    <ModalReason
                        name="seller-cancel-reason"
                        label="Alasan (ditampilkan ke pembeli)"
                        reasons={SELLER_CANCEL_REASONS}
                        reason={cancelReason}
                        onReason={setCancelReason}
                        message={cancelMessage}
                        onMessage={setCancelMessage}
                        messageLabel="Pesan untuk pembeli"
                        messagePlaceholder="Contoh: Maaf, stok habis. Mau diganti varian lain?"
                    />
                    <ModalNotice icon={Info}>
                        Pembatalan mengembalikan stok, tapi terlalu sering
                        membatalkan bisa menurunkan kepercayaan pembeli ke
                        tokomu.
                    </ModalNotice>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={processing}
                            >
                                Tetap proses
                            </Button>
                        </DialogClose>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={
                                processing ||
                                joinReason(cancelReason, cancelMessage) === ''
                            }
                            onClick={confirmCancel}
                        >
                            {processing ? (
                                <Spinner
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            ) : (
                                <X className="size-4" aria-hidden="true" />
                            )}
                            Batalkan pesanan
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </WorkspacePage>
    );
}

function HeaderPill({
    icon: Icon,
    onClick,
    disabled,
    children,
}: {
    icon: typeof Search;
    onClick: () => void;
    disabled?: boolean;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50"
        >
            <Icon className="size-4" aria-hidden="true" />
            {children}
        </button>
    );
}

function StatusTag({
    item,
    className,
}: {
    item: SellerOrderItem;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center justify-center rounded-full px-3 py-[5px] text-xs font-bold whitespace-nowrap',
                needsAnswer(item.refund)
                    ? 'bg-[#FEF3C7] text-[#92400E]'
                    : STATUS_TAG[item.status.code],
                className,
            )}
        >
            {needsAnswer(item.refund) ? 'Uang kembali' : item.status.label}
        </span>
    );
}

function OrderRow({
    item,
    active,
    onSelect,
}: {
    item: SellerOrderItem;
    active: boolean;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            aria-pressed={active}
            aria-label={`Lihat pesanan ${orderCode(item)} dari ${item.buyer.name}`}
            className={cn(
                'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-[24px] px-4 py-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:flex lg:rounded-full',
                active ? 'bg-brand-soft' : 'bg-[#F8FAFC] hover:bg-canvas',
            )}
        >
            <span
                className="truncate text-[13px] font-bold text-ink lg:w-[84px]"
                title={orderCode(item)}
            >
                {shortCode(item)}
            </span>
            <span className="row-span-2 justify-self-end lg:hidden">
                <StatusTag item={item} />
            </span>
            <span className="flex min-w-0 flex-col lg:w-[130px]">
                <span className="truncate text-[13px] font-bold text-ink">
                    {item.buyer.name}
                </span>
                <span className="truncate text-[11px] font-medium text-subtle">
                    {item.buyer.class ??
                        (item.source === 'offline' ? 'Offline · POS' : '—')}
                </span>
            </span>
            <span className="col-span-2 truncate text-[13px] font-medium text-ink lg:col-auto lg:min-w-0 lg:flex-1">
                {itemName(item)} ×{item.quantity}
                {item.is_pre_order && (
                    <span className="ml-1.5 text-[11px] font-bold text-[#B45309]">
                        PO
                    </span>
                )}
            </span>
            <span className="hidden items-center gap-1.5 lg:flex lg:w-24">
                <Bell
                    className="size-3 shrink-0 text-subtle"
                    aria-hidden="true"
                />
                <span className="truncate text-xs font-semibold text-ink">
                    {pickupLabel(item)}
                </span>
            </span>
            <span className="text-[13px] font-bold text-ink tabular-nums lg:w-[92px]">
                {rupiah(item.subtotal)}
            </span>
            <span className="hidden lg:block lg:w-[100px]">
                <StatusTag item={item} className="w-full" />
            </span>
        </button>
    );
}

function PagerLink({
    url,
    label,
    active,
    ariaLabel,
}: {
    url: string | null;
    label: string;
    active?: boolean;
    ariaLabel?: string;
}) {
    const className = cn(
        'flex size-9 items-center justify-center rounded-full text-[13px] font-bold tabular-nums',
        active ? 'bg-ink text-white' : 'bg-canvas text-ink',
    );

    if (!url || active) {
        return (
            <span
                className={cn(className, !url && !active && 'opacity-40')}
                aria-current={active ? 'page' : undefined}
                aria-label={ariaLabel}
            >
                {label}
            </span>
        );
    }

    return (
        <Link
            href={url}
            preserveScroll
            aria-label={ariaLabel}
            className={cn(
                className,
                'transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
            )}
        >
            {label}
        </Link>
    );
}

type Step = {
    label: string;
    meta: string;
    state: 'done' | 'todo' | 'cancelled';
};

function timelineFor(item: SellerOrderItem): Step[] {
    const status = item.status.code;
    const paid = item.payment.status.code === 'paid';
    const prepared = item.is_pre_order
        ? ['ready', 'sent', 'completed'].includes(status)
        : ['packed', 'sent', 'completed'].includes(status);
    const handedOver = ['sent', 'completed'].includes(status);
    const pickup =
        pickupLabel(item) +
        (item.pickup.location ? ` · ${item.pickup.location}` : '');

    const steps: Step[] = [
        {
            label: 'Dipesan',
            meta: `${clock(item.created_at)} · ${item.source === 'offline' ? 'kasir POS' : 'via aplikasi'}`,
            state: 'done',
        },
        {
            label: 'Dibayar',
            meta: paid
                ? `${clock(item.payment.confirmed_at ?? item.payment_confirmed_at)} · ${item.payment.method.label}`
                : item.payment.status.label,
            state: paid ? 'done' : 'todo',
        },
        {
            label: item.is_pre_order ? 'Diproduksi' : 'Dikemas',
            meta: prepared
                ? item.is_pre_order
                    ? 'Produksi selesai'
                    : 'Siap diserahkan'
                : status === 'in_production'
                  ? 'Sedang diproduksi'
                  : '—',
            state: prepared ? 'done' : 'todo',
        },
        {
            label: item.pickup.method === 'delivery' ? 'Diantar' : 'Diambil',
            meta: status === 'completed' ? `Selesai · ${pickup}` : pickup,
            state: handedOver ? 'done' : 'todo',
        },
    ];

    if (status === 'cancelled') {
        const firstTodo = steps.findIndex((step) => step.state === 'todo');
        const cut = firstTodo === -1 ? steps.length : firstTodo;

        return [
            ...steps.slice(0, cut),
            {
                label: 'Dibatalkan',
                meta: clock(item.cancelled_at),
                state: 'cancelled',
            },
        ];
    }

    return steps;
}

function OrderDetailPanel({
    ref,
    item,
    processing,
    onPrimary,
    onCancel,
    onChat,
}: {
    ref: React.Ref<HTMLElement>;
    item: SellerOrderItem;
    processing: boolean;
    onPrimary: () => void;
    onCancel: () => void;
    onChat: () => void;
}) {
    const approve = needsPaymentApproval(item);
    const action = nextActionFor(item);
    const primaryLabel = approve ? 'Tandai lunas' : action?.action;
    const lowStock =
        item.product.stock !== null &&
        item.product.stock <= LOW_STOCK_THRESHOLD &&
        !['completed', 'cancelled'].includes(item.status.code);
    const buyerMeta = [
        item.buyer.class,
        item.buyer.order_count ? `pesanan ke-${item.buyer.order_count}` : null,
    ]
        .filter(Boolean)
        .join(' · ');

    return (
        <section
            ref={ref}
            aria-label={`Detail pesanan ${orderCode(item)}`}
            className="flex scroll-mt-20 flex-col gap-[18px] rounded-[32px] bg-white p-6 xl:sticky xl:top-5"
        >
            <div className="flex items-center gap-3">
                <Link
                    href={detailHref(item)}
                    className="group flex min-w-0 flex-1 items-center gap-1.5 text-xl font-extrabold text-ink focus-visible:outline-none"
                >
                    <span
                        className="truncate group-hover:underline group-focus-visible:underline"
                        title={orderCode(item)}
                    >
                        {shortCode(item)}
                    </span>
                    <ExternalLink
                        className="size-3.5 shrink-0 text-subtle"
                        aria-label="Buka detail lengkap"
                    />
                </Link>
                <StatusTag item={item} />
            </div>

            <div className="flex items-center gap-2.5 rounded-full bg-canvas p-2">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FDE68A] text-[13px] font-extrabold text-[#92400E]">
                    {initials(item.buyer.name) || '?'}
                </span>
                <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink">
                        {item.buyer.name}
                    </p>
                    <p className="truncate text-xs font-medium text-subtle">
                        {buyerMeta ||
                            (item.source === 'offline'
                                ? 'Penjualan kasir UP Jurusan'
                                : 'Pembeli')}
                    </p>
                </div>
                {item.source === 'online' && (
                    <button
                        type="button"
                        onClick={onChat}
                        aria-label={`Chat ${item.buyer.name}`}
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        <MessageCircle className="size-4" aria-hidden="true" />
                    </button>
                )}
            </div>

            <div className="flex flex-col gap-2.5">
                <div className="flex items-start gap-3 text-[13px]">
                    <span className="min-w-0 flex-1 font-medium text-ink">
                        {itemName(item)} ×{item.quantity}
                    </span>
                    <span className="font-semibold text-ink tabular-nums">
                        {rupiah(item.price * item.quantity)}
                    </span>
                </div>
                <div className="h-px bg-line" />
                <div className="flex items-center gap-3">
                    <span className="min-w-0 flex-1 text-[13px] font-semibold text-subtle">
                        Total ·{' '}
                        {item.payment.status.code === 'paid'
                            ? `lunas via ${item.payment.method.label}`
                            : `${item.payment.status.label.toLowerCase()} · ${item.payment.method.label}`}
                    </span>
                    <span className="text-base font-extrabold text-ink tabular-nums">
                        {rupiah(item.subtotal)}
                    </span>
                </div>
            </div>

            {lowStock && (
                <p className="flex items-center gap-2 rounded-full bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#92400E]">
                    <TriangleAlert
                        className="size-3.5 shrink-0 text-[#B45309]"
                        aria-hidden="true"
                    />
                    {item.product.name}: sisa {item.product.stock} stok
                </p>
            )}

            {item.is_pre_order && (
                <p className="rounded-[20px] bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#92400E]">
                    Pre-order {item.pre_order_estimate_days} hari
                    {item.pre_order_deadline &&
                        ` · deadline ${item.pre_order_deadline}`}
                    {item.pre_order_note && ` · ${item.pre_order_note}`}
                </p>
            )}

            <p className="text-[11px] font-bold tracking-[0.5px] text-subtle uppercase">
                Progres
            </p>
            <ol className="flex flex-col gap-3.5">
                {timelineFor(item).map((step) => (
                    <li key={step.label} className="flex items-center gap-3">
                        <span
                            className={cn(
                                'flex size-6 shrink-0 items-center justify-center rounded-full',
                                step.state === 'done' && 'bg-brand text-white',
                                step.state === 'todo' && 'bg-canvas',
                                step.state === 'cancelled' &&
                                    'bg-[#DC2626] text-white',
                            )}
                        >
                            {step.state === 'done' && (
                                <Check
                                    className="size-[13px]"
                                    aria-hidden="true"
                                />
                            )}
                            {step.state === 'cancelled' && (
                                <X className="size-[13px]" aria-hidden="true" />
                            )}
                        </span>
                        <span className="min-w-0">
                            <span
                                className={cn(
                                    'block text-[13px] font-bold',
                                    step.state === 'todo'
                                        ? 'text-subtle'
                                        : 'text-ink',
                                )}
                            >
                                {step.label}
                                <span className="sr-only">
                                    {step.state === 'done'
                                        ? ' (selesai)'
                                        : step.state === 'todo'
                                          ? ' (belum)'
                                          : ''}
                                </span>
                            </span>
                            <span className="block truncate text-[11px] font-medium text-subtle">
                                {step.meta}
                            </span>
                        </span>
                    </li>
                ))}
            </ol>

            {!item.managed_by_up_jurusan && item.refund && (
                <SellerRefundPanel
                    refund={item.refund}
                    buyer={item.buyer.name}
                    product={itemName(item)}
                    payForm={payRefund.form(item.id)}
                    rejectForm={rejectRefund.form(item.id)}
                />
            )}

            {item.managed_by_up_jurusan ? (
                <p className="rounded-full bg-canvas px-4 py-3 text-center text-xs font-semibold text-subtle">
                    {item.source === 'offline'
                        ? 'Terjual di kasir UP Jurusan'
                        : 'Pemenuhan dikelola UP Jurusan'}
                </p>
            ) : (
                <div className="flex gap-2">
                    {canCancel(item) && (
                        <button
                            type="button"
                            onClick={onCancel}
                            disabled={processing}
                            className="inline-flex h-12 items-center justify-center rounded-full bg-canvas px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none disabled:opacity-50"
                        >
                            Batalkan
                        </button>
                    )}
                    {primaryLabel ? (
                        <button
                            type="button"
                            onClick={onPrimary}
                            disabled={processing}
                            aria-busy={processing}
                            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-brand px-[18px] text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-60"
                        >
                            {processing ? (
                                <Spinner
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            ) : (
                                <PackageCheck
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            {processing ? 'Memproses…' : primaryLabel}
                        </button>
                    ) : (
                        <Link
                            href={detailHref(item)}
                            className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-canvas px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            Lihat detail
                        </Link>
                    )}
                </div>
            )}
        </section>
    );
}

SellerOrdersIndex.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: ordersIndex() }],
};
