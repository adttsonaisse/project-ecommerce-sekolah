import { Head, Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    AlertTriangle,
    ArrowUpRight,
    BadgeDollarSign,
    BarChart3,
    Boxes,
    ChevronRight,
    Clock3,
    Inbox,
    Package,
    Search,
    ShoppingBag,
    ShoppingCart,
    Store,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import {
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from '@/components/ui/chart';
import type { ChartConfig } from '@/components/ui/chart';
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
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatCard,
    WorkspaceStatGrid,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { cn } from '@/lib/utils';
import { dashboard as sellerDashboard } from '@/routes/seller';
import { index as sellerInventoryIndex } from '@/routes/seller/inventory';
import { index as sellerOrdersIndex } from '@/routes/seller/orders';
import {
    create as sellerProductsCreate,
    index as sellerProductsIndex,
} from '@/routes/seller/products';

type StatTone = 'blue' | 'emerald' | 'amber' | 'rose';
type OrderStatus =
    'pending' | 'in_production' | 'ready' | 'packed' | 'sent' | 'completed';
type SellerIconKey =
    | 'badgeDollarSign'
    | 'boxes'
    | 'clock3'
    | 'package'
    | 'shoppingBag'
    | 'shoppingCart'
    | 'store';

type SellerDashboardProps = {
    dashboard: {
        stats: {
            label: string;
            value: string;
            context: string;
            tone: StatTone;
            icon: SellerIconKey;
        }[];
        salesData: { day: string; sales: number }[];
        activeOrderData: { key: string; label: string; value: number }[];
        orders: {
            id: number;
            source: 'online' | 'offline';
            code?: string;
            order_id: number | string;
            buyer: string;
            product: string;
            amount: string;
            meta: string | null;
            gross_amount: string | null;
            commission_amount: string | null;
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
        tasks: {
            title: string;
            detail: string;
            action: string;
            icon: SellerIconKey;
            tone: StatTone;
        }[];
    };
};

const iconMap: Record<SellerIconKey, LucideIcon> = {
    badgeDollarSign: BadgeDollarSign,
    boxes: Boxes,
    clock3: Clock3,
    package: Package,
    shoppingBag: ShoppingBag,
    shoppingCart: ShoppingCart,
    store: Store,
};

const workspaceToneMap: Record<
    StatTone,
    'primary' | 'success' | 'warning' | 'danger'
> = {
    blue: 'primary',
    emerald: 'success',
    amber: 'warning',
    rose: 'danger',
};

const iconToneStyles: Record<StatTone, string> = {
    blue: 'bg-[#0071e3]/10 text-[#0071e3]',
    emerald: 'bg-[#34c759]/12 text-[#1b7432]',
    amber: 'bg-[#ff9500]/12 text-[#9a5500]',
    rose: 'bg-[#ff3b30]/12 text-[#c92a22]',
};

const statusLabels: Record<OrderStatus, string> = {
    pending: 'Menunggu',
    in_production: 'Diproduksi',
    ready: 'Siap',
    packed: 'Dikemas',
    sent: 'Dikirim',
    completed: 'Selesai',
};

const salesConfig = {
    sales: { label: 'Pendapatan seller', color: '#0071e3' },
} satisfies ChartConfig;

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

export default function SellerDashboard({
    dashboard: data,
}: SellerDashboardProps) {
    const hasSales = data.salesData.some((item) => item.sales > 0);
    const taskHref = (action: string) => {
        if (action === 'Tambah produk') {
            return sellerProductsCreate();
        }

        if (action === 'Lihat produk') {
            return sellerProductsIndex();
        }

        return sellerOrdersIndex();
    };

    return (
        <WorkspacePage>
            <Head title="Dashboard Seller" />

            <WorkspaceHeader
                title="Dashboard Seller"
                description="Pantau pendapatan yang diakui dan selesaikan pekerjaan toko yang masih menunggu."
            />

            <WorkspaceStatGrid columns={4}>
                {data.stats.map((stat) => {
                    const Icon = iconMap[stat.icon];

                    return (
                        <WorkspaceStatCard
                            key={stat.label}
                            label={stat.label}
                            value={stat.value}
                            hint={stat.context}
                            icon={<Icon className="size-4" />}
                            tone={workspaceToneMap[stat.tone]}
                        />
                    );
                })}
            </WorkspaceStatGrid>

            <section className="space-y-3">
                <h2 className="font-heading text-base font-semibold tracking-[-0.014em] text-[#1d1d1f]">
                    Status Pesanan Aktif
                </h2>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {data.activeOrderData.map((item) => (
                        <Link
                            key={item.key}
                            href={sellerOrdersIndex()}
                            aria-label={`Lihat pesanan ${item.label}`}
                            className="rounded-[12px] bg-[#f5f5f7] p-4 transition-all duration-200 hover:shadow-[3px_5px_30px_rgba(0,0,0,0.08)]"
                        >
                            <p className="text-sm font-medium text-[#6e6e73]">
                                {item.label}
                            </p>
                            <p className="mt-2 text-2xl font-semibold tracking-[-0.02em] text-[#1d1d1f] tabular-nums">
                                {item.value}
                            </p>
                            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#0071e3]">
                                Lihat pesanan
                                <ChevronRight className="size-3.5" />
                            </span>
                        </Link>
                    ))}
                </div>
            </section>

            <section className="grid gap-6 lg:grid-cols-2">
                <WorkspaceSection
                    title="Tugas Seller"
                    description="Pekerjaan operasional yang memerlukan perhatian segera."
                >
                    {data.tasks.length === 0 ? (
                        <WorkspaceEmptyState
                            icon={<Package className="size-5" />}
                            title="Tidak ada tugas mendesak"
                            description="Semua pekerjaan operasional sudah selesai. Anda dapat menambah produk baru."
                            action={{
                                label: 'Tambah Produk',
                                href: sellerProductsCreate().url,
                            }}
                        />
                    ) : (
                        <div className="space-y-3">
                            {data.tasks.map((task) => {
                                const Icon = iconMap[task.icon];

                                return (
                                    <div
                                        key={task.title}
                                        className="flex flex-col items-stretch gap-3 rounded-[8px] bg-white p-3.5 sm:flex-row sm:items-center"
                                    >
                                        <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                                            <span
                                                className={cn(
                                                    'grid size-9 shrink-0 place-items-center rounded-[8px]',
                                                    iconToneStyles[task.tone],
                                                )}
                                                aria-hidden="true"
                                            >
                                                <Icon className="size-4" />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-semibold text-[#1d1d1f]">
                                                    {task.title}
                                                </p>
                                                <p className="text-xs text-[#6e6e73]">
                                                    {task.detail}
                                                </p>
                                            </div>
                                        </div>
                                        <Button
                                            asChild
                                            variant="outline"
                                            className="min-h-11 w-full shrink-0 sm:min-h-9 sm:w-auto"
                                        >
                                            <Link href={taskHref(task.action)}>
                                                {task.action}
                                            </Link>
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </WorkspaceSection>

                <WorkspaceSection
                    title="Perhatian Stok"
                    description="Stok habis dan menipis untuk produk siap jual."
                >
                    {data.stockAlerts.length === 0 ? (
                        <WorkspaceEmptyState
                            icon={<Search className="size-5" />}
                            title="Stok produk aman"
                            description="Tidak ada produk hampir habis. Pantau inventori untuk restock tepat waktu."
                            action={{
                                label: 'Kelola Inventori',
                                href: sellerInventoryIndex().url,
                            }}
                        />
                    ) : (
                        <div className="space-y-3">
                            {data.stockAlerts.map((item) => (
                                <div
                                    key={item.sku}
                                    className={cn(
                                        'flex items-center justify-between gap-3 rounded-[8px] border-l-4 bg-white p-3.5',
                                        item.tone === 'danger'
                                            ? 'border-l-[#ff3b30]'
                                            : 'border-l-[#ff9500]',
                                    )}
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <AlertTriangle
                                            className={cn(
                                                'size-4 shrink-0',
                                                item.tone === 'danger'
                                                    ? 'text-[#c92a22]'
                                                    : 'text-[#9a5500]',
                                            )}
                                            aria-hidden="true"
                                        />
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-[#1d1d1f]">
                                                {item.product}
                                            </p>
                                            <p className="text-xs text-[#6e6e73]">
                                                Stok {item.stock}
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="min-h-11 shrink-0 bg-white sm:min-h-9"
                                    >
                                        <Link
                                            href={sellerInventoryIndex()}
                                            aria-label={`Kelola stok ${item.product}`}
                                        >
                                            Kelola Stok
                                        </Link>
                                    </Button>
                                </div>
                            ))}
                        </div>
                    )}
                </WorkspaceSection>
            </section>

            <WorkspaceSection
                title="Pendapatan 7 Hari Terakhir"
                description="Pendapatan dari pesanan online terbayar dan hak seller dari POS."
            >
                {!hasSales ? (
                    <WorkspaceEmptyState
                        icon={<BarChart3 className="size-5" />}
                        title="Belum ada pendapatan"
                        description="Pendapatan 7 hari terakhir masih kosong. Transaksi terbayar akan muncul di grafik ini."
                        action={{
                            label: 'Lihat Pesanan',
                            href: sellerOrdersIndex().url,
                        }}
                    />
                ) : (
                    <ChartContainer
                        config={salesConfig}
                        className="aspect-auto h-72 w-full"
                    >
                        <AreaChart
                            accessibilityLayer
                            data={data.salesData}
                            margin={{
                                left: -10,
                                right: 12,
                                top: 12,
                            }}
                        >
                            <defs>
                                <linearGradient
                                    id="seller-sales"
                                    x1="0"
                                    y1="0"
                                    x2="0"
                                    y2="1"
                                >
                                    <stop
                                        offset="5%"
                                        stopColor="var(--color-sales)"
                                        stopOpacity={0.28}
                                    />
                                    <stop
                                        offset="95%"
                                        stopColor="var(--color-sales)"
                                        stopOpacity={0.02}
                                    />
                                </linearGradient>
                            </defs>
                            <CartesianGrid vertical={false} />
                            <XAxis
                                dataKey="day"
                                tickLine={false}
                                axisLine={false}
                                tickMargin={10}
                            />
                            <YAxis
                                tickLine={false}
                                axisLine={false}
                                width={76}
                                tickFormatter={(value) =>
                                    `Rp ${Number(value) / 1000}rb`
                                }
                            />
                            <ChartTooltip
                                cursor={false}
                                content={
                                    <ChartTooltipContent
                                        formatter={(value) => (
                                            <div className="flex min-w-40 flex-1 items-center justify-between gap-3">
                                                <span className="text-muted-foreground">
                                                    Pendapatan seller
                                                </span>
                                                <span className="font-mono font-medium">
                                                    {formatRupiah(
                                                        Number(value),
                                                    )}
                                                </span>
                                            </div>
                                        )}
                                    />
                                }
                            />
                            <Area
                                type="monotone"
                                dataKey="sales"
                                stroke="var(--color-sales)"
                                fill="url(#seller-sales)"
                                strokeWidth={2}
                            />
                        </AreaChart>
                    </ChartContainer>
                )}
            </WorkspaceSection>

            <section className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
                <WorkspaceSection
                    title="Transaksi Terbaru"
                    description="Pesanan online dan penjualan POS terbaru."
                    headerAction={
                        <Button
                            asChild
                            variant="ghost"
                            size="sm"
                            className="min-h-11 sm:min-h-9"
                        >
                            <Link href={sellerOrdersIndex()}>
                                Semua Transaksi
                                <ArrowUpRight className="size-4" />
                            </Link>
                        </Button>
                    }
                    noPadding
                >
                    {data.orders.length === 0 ? (
                        <WorkspaceEmptyState
                            icon={<Inbox className="size-5" />}
                            title="Belum ada transaksi"
                            description="Transaksi online dan POS terbaru akan tampil di sini."
                            action={{
                                label: 'Lihat Pesanan',
                                href: sellerOrdersIndex().url,
                            }}
                        />
                    ) : (
                        <>
                            <div className="hidden overflow-x-auto bg-white md:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="px-5">
                                                Kode
                                            </TableHead>
                                            <TableHead className="px-5">
                                                Produk
                                            </TableHead>
                                            <TableHead className="px-5">
                                                Nilai
                                            </TableHead>
                                            <TableHead className="px-5">
                                                Status
                                            </TableHead>
                                            <TableHead className="px-5 text-right">
                                                Waktu
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {data.orders.map((order) => (
                                            <TableRow
                                                key={`${order.source}-${order.id}`}
                                            >
                                                <TableCell className="px-5 font-medium">
                                                    <div className="space-y-1">
                                                        <p className="font-mono text-sm font-semibold text-[#1d1d1f]">
                                                            {order.code ??
                                                                `#${order.order_id}`}
                                                        </p>
                                                        <WorkspaceStatusBadge
                                                            tone={
                                                                order.source ===
                                                                'offline'
                                                                    ? 'success'
                                                                    : 'info'
                                                            }
                                                            label={
                                                                order.source ===
                                                                'offline'
                                                                    ? 'POS'
                                                                    : 'Online'
                                                            }
                                                        />
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-5 text-[#1d1d1f]">
                                                    {order.product}
                                                </TableCell>
                                                <TableCell className="px-5 font-semibold text-[#1d1d1f] tabular-nums">
                                                    {order.amount}
                                                </TableCell>
                                                <TableCell className="px-5">
                                                    <WorkspaceStatusBadge
                                                        status={order.status}
                                                        label={
                                                            statusLabels[
                                                                order.status
                                                            ]
                                                        }
                                                    />
                                                </TableCell>
                                                <TableCell className="px-5 text-right text-[#6e6e73]">
                                                    <time
                                                        dateTime={order.time}
                                                        className="tabular-nums"
                                                    >
                                                        {order.time}
                                                    </time>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <div className="divide-y divide-[#d2d2d7]/60 bg-white md:hidden">
                                {data.orders.map((order) => (
                                    <div
                                        key={`m-${order.source}-${order.id}`}
                                        className="space-y-2 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="font-mono text-xs font-semibold text-[#6e6e73]">
                                                    {order.code ??
                                                        `#${order.order_id}`}
                                                </p>
                                                <p className="truncate text-sm font-semibold text-[#1d1d1f]">
                                                    {order.product}
                                                </p>
                                            </div>
                                            <WorkspaceStatusBadge
                                                status={order.status}
                                                label={
                                                    statusLabels[order.status]
                                                }
                                            />
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                            <span className="font-semibold text-[#1d1d1f] tabular-nums">
                                                {order.amount}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <WorkspaceStatusBadge
                                                    tone={
                                                        order.source ===
                                                        'offline'
                                                            ? 'success'
                                                            : 'info'
                                                    }
                                                    label={
                                                        order.source ===
                                                        'offline'
                                                            ? 'POS'
                                                            : 'Online'
                                                    }
                                                />
                                                <span className="text-[#6e6e73] tabular-nums">
                                                    {order.time}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </WorkspaceSection>

                <WorkspaceSection
                    title="Produk Terlaris Online"
                    description="Pesanan online terbayar sepanjang waktu."
                >
                    {data.topProducts.length === 0 ? (
                        <WorkspaceEmptyState
                            icon={<Package className="size-5" />}
                            title="Belum ada penjualan"
                            description="Produk terlaris dari pesanan terbayar akan muncul di sini."
                            action={{
                                label: 'Lihat Produk',
                                href: sellerProductsIndex().url,
                            }}
                        />
                    ) : (
                        <ul className="divide-y divide-[#d2d2d7]/60">
                            {data.topProducts.map((product, index) => (
                                <li
                                    key={product.name}
                                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-[#1d1d1f]">
                                            {index + 1}. {product.name}
                                        </p>
                                        <p className="text-xs text-[#6e6e73]">
                                            {product.category}
                                        </p>
                                    </div>
                                    <div className="shrink-0 text-right">
                                        <p className="text-sm font-semibold text-[#1d1d1f]">
                                            {product.sold}
                                        </p>
                                        <p className="text-xs font-medium text-[#1b7432]">
                                            {product.revenue}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </WorkspaceSection>
            </section>
        </WorkspacePage>
    );
}

SellerDashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard Seller', href: sellerDashboard() }],
};
