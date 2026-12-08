import { Head, Link, router, usePage } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    CalendarDays,
    ChevronDown,
    Coffee,
    Coins,
    NotebookPen,
    Package,
    PencilRuler,
    Receipt,
    Shirt,
    Sparkles,
    TriangleAlert,
    UserPlus,
    UtensilsCrossed,
    Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSearchPill,
} from '@/components/workspace';
import { shortOrderCode } from '@/lib/order-code';
import { cn } from '@/lib/utils';
import { dashboard as sellerDashboard } from '@/routes/seller';
import { index as sellerInventoryIndex } from '@/routes/seller/inventory';
import { index as sellerOrdersIndex } from '@/routes/seller/orders';
import { index as sellerProductsIndex } from '@/routes/seller/products';

type OrderStatus =
    | 'pending'
    | 'in_production'
    | 'ready'
    | 'packed'
    | 'sent'
    | 'completed'
    | 'cancelled';

type SeriesPoint = { label: string; value: number };
type SeriesKey = 'day' | 'week' | 'month';
type KpiKey = 'revenue' | 'orders' | 'average' | 'new_buyers';

type SellerDashboardProps = {
    dashboard: {
        recentOrders: {
            id: number;
            source: 'online' | 'offline';
            code?: string;
            order_id: number | string;
            buyer: string;
            product: string;
            amount: string;
            status: OrderStatus;
            time: string;
        }[];
        topProducts: {
            name: string;
            category: string;
            sold: string;
            revenue: string;
        }[];
        stockAlerts: {
            product: string;
            sku: string;
            stock: string;
            tone: 'warning' | 'danger';
        }[];
        insights: {
            range: number;
            period: { from: string; to: string };
            kpis: {
                key: KpiKey;
                label: string;
                value: number;
                delta: number | null;
            }[];
            series: Record<SeriesKey, SeriesPoint[]>;
            categories: {
                items: { name: string; share: number; value: number }[];
                insight: string | null;
            };
        };
    };
};

const KPI_ICONS: Record<KpiKey, LucideIcon> = {
    revenue: Wallet,
    orders: Receipt,
    average: Coins,
    new_buyers: UserPlus,
};

const SERIES_TABS: { key: SeriesKey; label: string }[] = [
    { key: 'day', label: 'Hari' },
    { key: 'week', label: 'Minggu' },
    { key: 'month', label: 'Bulan' },
];

const RANGE_OPTIONS = [
    { value: 7, label: '7 hari terakhir', short: 'Minggu ini' },
    { value: 30, label: '30 hari terakhir', short: 'Bulan ini' },
];

const CATEGORY_COLORS = ['#4F46E5', '#0F172A', '#A5B4FC', '#CBD5E1'];

type OrderFilter = 'all' | 'pending' | 'ready' | 'done';

const ORDER_FILTERS: { key: OrderFilter; label: string }[] = [
    { key: 'all', label: 'Semua' },
    { key: 'pending', label: 'Menunggu' },
    { key: 'ready', label: 'Siap' },
    { key: 'done', label: 'Selesai' },
];

const orderGroup = (status: OrderStatus): Exclude<OrderFilter, 'all'> => {
    if (status === 'completed') {
        return 'done';
    }

    if (status === 'ready' || status === 'packed' || status === 'sent') {
        return 'ready';
    }

    return 'pending';
};

const ORDER_PILL: Record<Exclude<OrderFilter, 'all'>, string> = {
    pending: 'bg-[#FEF3C7] text-[#B45309]',
    ready: 'bg-[#DBEAFE] text-[#1D4ED8]',
    done: 'bg-brand-soft text-[#4338CA]',
};

const ORDER_PILL_LABEL: Record<OrderStatus, string> = {
    pending: 'Menunggu',
    in_production: 'Diproduksi',
    ready: 'Siap diambil',
    packed: 'Siap diambil',
    sent: 'Dikirim',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
};

const trimDecimal = (value: number, digits: number) =>
    value
        .toFixed(digits)
        .replace(/\.?0+$/, '')
        .replace('.', ',');

/** "Rp 4,82 jt", "Rp 15,2 rb", "Rp 800". */
const shortRupiah = (value: number) => {
    if (value >= 1_000_000) {
        return `Rp ${trimDecimal(value / 1_000_000, 2)} jt`;
    }

    if (value >= 1_000) {
        return `Rp ${trimDecimal(value / 1_000, 1)} rb`;
    }

    return `Rp ${value}`;
};

const formatKpi = (key: KpiKey, value: number) =>
    key === 'revenue' || key === 'average'
        ? shortRupiah(value)
        : value.toLocaleString('id-ID');

const formatDelta = (delta: number) =>
    `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${trimDecimal(Math.abs(delta), 1)}%`;

const formatDay = (date: string, withYear = false) =>
    new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        ...(withYear ? { year: 'numeric' } : {}),
    }).format(new Date(`${date}T00:00:00`));

const greeting = () => {
    const hour = new Date().getHours();

    if (hour < 11) {
        return 'Selamat pagi';
    }

    if (hour < 15) {
        return 'Selamat siang';
    }

    if (hour < 18) {
        return 'Selamat sore';
    }

    return 'Selamat malam';
};

const productIcon = (category: string, name: string): LucideIcon => {
    const text = `${category} ${name}`.toLowerCase();

    if (/minum|kopi|teh|jus|susu|drink/.test(text)) {
        return Coffee;
    }

    if (/makan|jajan|snack|kue|roti|risol|kripik|keripik|goreng/.test(text)) {
        return UtensilsCrossed;
    }

    if (/buku|notebook|kertas/.test(text)) {
        return NotebookPen;
    }

    if (/tulis|pulpen|pensil|stationery/.test(text)) {
        return PencilRuler;
    }

    if (/merch|kaos|hoodie|baju|seragam|stiker/.test(text)) {
        return Shirt;
    }

    return Package;
};

export default function SellerDashboard({
    dashboard: data,
}: SellerDashboardProps) {
    const { auth } = usePage().props;
    const { insights } = data;
    const firstName = auth.user?.name.split(' ')[0] ?? '';
    const range =
        RANGE_OPTIONS.find((option) => option.value === insights.range) ??
        RANGE_OPTIONS[0];

    return (
        <WorkspacePage>
            <Head title="Dashboard Seller" />

            <WorkspaceHeader
                title={`${greeting()}, ${firstName} 👋`}
                description={`Begini performa tokomu ${range.label} · ${formatDay(insights.period.from)} – ${formatDay(insights.period.to, true)}`}
                actions={
                    <>
                        <WorkspaceSearchPill className="hidden xl:block" />
                        <RangePill current={range.value} label={range.short} />
                    </>
                }
            />

            <section
                aria-label="Ringkasan metrik"
                className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
                {insights.kpis.map((kpi, index) => (
                    <KpiPill key={kpi.key} kpi={kpi} highlight={index === 0} />
                ))}
            </section>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                <SalesCard series={insights.series} />
                <CategoryCard categories={insights.categories} />
            </div>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                <RecentOrdersCard orders={data.recentOrders} />
                <TopProductsCard
                    products={data.topProducts}
                    alert={data.stockAlerts[0]}
                />
            </div>
        </WorkspacePage>
    );
}

function RangePill({ current, label }: { current: number; label: string }) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-semibold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <CalendarDays className="size-4" aria-hidden="true" />
                    {label}
                    <ChevronDown
                        className="size-3.5 text-subtle"
                        aria-hidden="true"
                    />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
                {RANGE_OPTIONS.map((option) => (
                    <DropdownMenuItem
                        key={option.value}
                        onSelect={() =>
                            router.get(
                                sellerDashboard().url,
                                option.value === 7
                                    ? {}
                                    : { range: option.value },
                                { preserveScroll: true },
                            )
                        }
                        className={cn(
                            option.value === current && 'font-bold text-brand',
                        )}
                    >
                        {option.label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function KpiPill({
    kpi,
    highlight,
}: {
    kpi: SellerDashboardProps['dashboard']['insights']['kpis'][number];
    highlight: boolean;
}) {
    const Icon = KPI_ICONS[kpi.key];

    return (
        <div
            className={cn(
                'flex items-center gap-3 rounded-full py-4 pr-[18px] pl-4',
                highlight ? 'bg-brand' : 'bg-white',
            )}
        >
            <span
                className={cn(
                    'flex size-11 shrink-0 items-center justify-center rounded-full',
                    highlight ? 'bg-white/15 text-white' : 'bg-canvas text-ink',
                )}
            >
                <Icon className="size-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
                <p
                    className={cn(
                        'truncate text-xs font-semibold',
                        highlight ? 'text-brand-soft' : 'text-subtle',
                    )}
                >
                    {kpi.label}
                </p>
                <p
                    className={cn(
                        'truncate text-xl leading-tight font-extrabold tabular-nums',
                        highlight ? 'text-white' : 'text-ink',
                    )}
                >
                    {formatKpi(kpi.key, kpi.value)}
                </p>
            </div>
            {kpi.delta !== null && (
                <span
                    className={cn(
                        'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums',
                        highlight
                            ? 'bg-white text-brand'
                            : kpi.delta < 0
                              ? 'bg-[#FEE2E2] text-[#DC2626]'
                              : 'bg-brand-soft text-brand',
                    )}
                >
                    {formatDelta(kpi.delta)}
                </span>
            )}
        </div>
    );
}

function Card({
    className,
    children,
    label,
}: {
    className?: string;
    children: React.ReactNode;
    label: string;
}) {
    return (
        <section
            aria-label={label}
            className={cn(
                'flex flex-col rounded-[32px] bg-white p-5 sm:p-6',
                className,
            )}
        >
            {children}
        </section>
    );
}

function SalesCard({ series }: { series: Record<SeriesKey, SeriesPoint[]> }) {
    const [tab, setTab] = useState<SeriesKey>('week');
    const points = series[tab];
    const total = points.reduce((sum, point) => sum + point.value, 0);
    const bestIndex = points.reduce(
        (best, point, index) =>
            point.value > points[best].value ? index : best,
        0,
    );
    const max = Math.max(...points.map((point) => point.value), 1);
    const [hovered, setHovered] = useState<number | null>(null);
    const activeIndex = hovered ?? (total > 0 ? bestIndex : null);
    const periodLabel =
        tab === 'day' ? 'hari ini' : tab === 'week' ? 'minggu ini' : '6 bulan';
    const bestLabel =
        tab === 'day'
            ? `jam tersibuk ${points[bestIndex].label}`
            : tab === 'week'
              ? `hari terbaik ${points[bestIndex].label}`
              : `bulan terbaik ${points[bestIndex].label}`;

    return (
        <Card label="Ringkasan penjualan" className="gap-[18px] xl:h-[360px]">
            <div className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="text-base font-bold text-ink">
                        Ringkasan penjualan
                    </h2>
                    <p className="text-[13px] font-medium text-subtle">
                        {total > 0
                            ? `${shortRupiah(total)} ${periodLabel} · ${bestLabel}`
                            : `Belum ada pendapatan ${periodLabel}`}
                    </p>
                </div>
                <div
                    role="tablist"
                    aria-label="Periode grafik"
                    className="flex gap-1.5 rounded-full bg-canvas p-1"
                >
                    {SERIES_TABS.map((item) => (
                        <button
                            key={item.key}
                            type="button"
                            role="tab"
                            aria-selected={tab === item.key}
                            onClick={() => {
                                setTab(item.key);
                                setHovered(null);
                            }}
                            className={cn(
                                'rounded-full px-3.5 py-[7px] text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                tab === item.key
                                    ? 'bg-ink text-white'
                                    : 'text-subtle hover:text-ink',
                            )}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            </div>

            <div
                className="flex h-60 flex-1 items-end gap-2.5 sm:gap-[18px] xl:h-auto"
                onMouseLeave={() => setHovered(null)}
            >
                {points.map((point, index) => {
                    const active = index === activeIndex;
                    const height = Math.max(
                        (point.value / max) * 100,
                        point.value > 0 ? 8 : 4,
                    );

                    return (
                        <div
                            key={`${tab}-${point.label}`}
                            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                            onMouseEnter={() => setHovered(index)}
                        >
                            <div className="flex w-full flex-1 flex-col items-center justify-end gap-2">
                                {active && (
                                    <span className="rounded-full bg-ink px-2.5 py-[5px] text-[11px] font-bold whitespace-nowrap text-white tabular-nums">
                                        {shortRupiah(point.value)}
                                    </span>
                                )}
                                <div
                                    role="img"
                                    aria-label={`${point.label}: ${shortRupiah(point.value)}`}
                                    className={cn(
                                        'w-full rounded-[18px] transition-[height,background-color] duration-300',
                                        active ? 'bg-brand' : 'bg-brand-soft',
                                    )}
                                    style={{ height: `${height}%` }}
                                />
                            </div>
                            <span
                                className={cn(
                                    'text-xs',
                                    active
                                        ? 'font-bold text-ink'
                                        : 'font-medium text-subtle',
                                )}
                            >
                                {point.label}
                            </span>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}

function CategoryCard({
    categories,
}: {
    categories: SellerDashboardProps['dashboard']['insights']['categories'];
}) {
    return (
        <Card
            label="Penjualan per kategori"
            className="gap-[18px] xl:h-[360px]"
        >
            <h2 className="text-base font-bold text-ink">
                Penjualan per kategori
            </h2>

            {categories.items.length === 0 ? (
                <div className="flex flex-1 flex-col justify-center gap-[18px]">
                    <div className="h-[18px] rounded-full bg-canvas" />
                    <p className="text-[13px] font-medium text-subtle">
                        Belum ada penjualan di periode ini.
                    </p>
                </div>
            ) : (
                <>
                    <div className="flex h-[18px] overflow-hidden rounded-full">
                        {categories.items.map((item, index) => (
                            <div
                                key={item.name}
                                style={{
                                    width: `${item.share}%`,
                                    backgroundColor: CATEGORY_COLORS[index],
                                }}
                            />
                        ))}
                    </div>

                    <ul className="flex flex-col gap-3.5">
                        {categories.items.map((item, index) => (
                            <li
                                key={item.name}
                                className="flex items-center gap-2.5"
                            >
                                <span
                                    className="size-2.5 shrink-0 rounded-full"
                                    style={{
                                        backgroundColor: CATEGORY_COLORS[index],
                                    }}
                                    aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-ink">
                                    {item.name}
                                </span>
                                <span className="text-[13px] font-bold text-ink tabular-nums">
                                    {item.share}%
                                </span>
                            </li>
                        ))}
                    </ul>

                    {categories.insight && (
                        <p className="flex items-center gap-2 rounded-full bg-brand-soft px-3.5 py-2.5 text-xs font-semibold text-[#3730A3]">
                            <Sparkles
                                className="size-3.5 shrink-0 text-brand"
                                aria-hidden="true"
                            />
                            <span className="truncate">
                                {categories.insight}
                            </span>
                        </p>
                    )}
                </>
            )}
        </Card>
    );
}

function RecentOrdersCard({
    orders,
}: {
    orders: SellerDashboardProps['dashboard']['recentOrders'];
}) {
    const [filter, setFilter] = useState<OrderFilter>('all');
    const visible = useMemo(
        () =>
            orders
                .filter(
                    (order) =>
                        filter === 'all' || orderGroup(order.status) === filter,
                )
                .slice(0, 5),
        [orders, filter],
    );

    return (
        <Card label="Pesanan terbaru" className="gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5 pb-1.5">
                <h2 className="min-w-0 flex-1 text-base font-bold text-ink">
                    Pesanan terbaru
                </h2>
                {ORDER_FILTERS.map((item) => (
                    <button
                        key={item.key}
                        type="button"
                        aria-pressed={filter === item.key}
                        onClick={() => setFilter(item.key)}
                        className={cn(
                            'rounded-full px-3.5 py-[7px] text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                            filter === item.key
                                ? 'bg-ink text-white'
                                : 'bg-canvas text-subtle hover:text-ink',
                        )}
                    >
                        {item.label}
                    </button>
                ))}
            </div>

            {visible.length === 0 ? (
                <p className="rounded-full bg-[#F8FAFC] px-4 py-3 text-[13px] font-medium text-subtle">
                    Belum ada pesanan di kategori ini.
                </p>
            ) : (
                visible.map((order) => {
                    const group = orderGroup(order.status);

                    return (
                        <Link
                            key={`${order.source}-${order.id}`}
                            href={sellerOrdersIndex()}
                            className="flex items-center gap-3.5 rounded-[24px] bg-[#F8FAFC] py-2.5 pr-3 pl-4 transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:rounded-full"
                        >
                            <span className="w-24 shrink-0 truncate text-[13px] font-bold text-ink sm:w-36">
                                {order.code
                                    ? shortOrderCode(order.code)
                                    : `#${order.order_id}`}
                            </span>
                            <span className="hidden w-[170px] shrink-0 truncate text-[13px] font-semibold text-ink md:block">
                                {order.buyer}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-subtle">
                                {order.product}
                            </span>
                            <span className="hidden shrink-0 text-[13px] font-bold text-ink tabular-nums sm:block">
                                {order.amount}
                            </span>
                            <span
                                className={cn(
                                    'shrink-0 rounded-full px-3 py-[5px] text-center text-xs font-bold sm:w-[130px]',
                                    order.status === 'cancelled'
                                        ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                        : ORDER_PILL[group],
                                )}
                            >
                                {ORDER_PILL_LABEL[order.status] ?? order.status}
                            </span>
                        </Link>
                    );
                })
            )}
        </Card>
    );
}

function TopProductsCard({
    products,
    alert,
}: {
    products: SellerDashboardProps['dashboard']['topProducts'];
    alert?: SellerDashboardProps['dashboard']['stockAlerts'][number];
}) {
    const items = products.slice(0, 4).map((product) => ({
        ...product,
        count: Number.parseInt(product.sold, 10) || 0,
    }));
    const max = Math.max(...items.map((item) => item.count), 1);

    return (
        <Card label="Produk terlaris" className="gap-3.5">
            <h2 className="text-base font-bold text-ink">Produk terlaris</h2>

            {items.length === 0 ? (
                <Link
                    href={sellerProductsIndex()}
                    className="text-[13px] font-medium text-subtle hover:text-brand"
                >
                    Produk terlaris dari pesanan terbayar akan muncul di sini.
                </Link>
            ) : (
                items.map((item) => {
                    const Icon = productIcon(item.category, item.name);

                    return (
                        <div key={item.name} className="flex flex-col gap-2">
                            <div className="flex items-center gap-2.5">
                                <span className="flex size-8 shrink-0 items-center justify-center rounded-[16px] bg-canvas text-ink">
                                    <Icon
                                        className="size-[15px]"
                                        aria-hidden="true"
                                    />
                                </span>
                                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">
                                    {item.name}
                                </span>
                                <span className="shrink-0 text-xs font-semibold text-subtle">
                                    {item.sold}
                                </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-canvas">
                                <div
                                    className="h-1.5 rounded-full bg-brand"
                                    style={{
                                        width: `${(item.count / max) * 100}%`,
                                    }}
                                />
                            </div>
                        </div>
                    );
                })
            )}

            {alert && (
                <Link
                    href={sellerInventoryIndex()}
                    className={cn(
                        'mt-auto flex items-center gap-2 rounded-full px-3.5 py-2.5 text-xs font-semibold transition-opacity hover:opacity-85',
                        alert.tone === 'danger'
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : 'bg-[#FEF3C7] text-[#92400E]',
                    )}
                >
                    <TriangleAlert
                        className={cn(
                            'size-3.5 shrink-0',
                            alert.tone === 'danger'
                                ? 'text-[#DC2626]'
                                : 'text-[#B45309]',
                        )}
                        aria-hidden="true"
                    />
                    <span className="truncate">
                        {alert.product}:{' '}
                        {alert.tone === 'danger'
                            ? 'stok habis'
                            : `sisa ${alert.stock}`}
                    </span>
                </Link>
            )}
        </Card>
    );
}

SellerDashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard Seller', href: sellerDashboard() }],
};
