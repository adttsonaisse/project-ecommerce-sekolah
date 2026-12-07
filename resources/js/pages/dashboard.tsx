import { Head, Link } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    ArrowUpRight,
    ClipboardCheck,
    PackageCheck,
    Store,
    Users,
    WalletCards,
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
    WorkspaceHeaderLinkButton,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatCard,
    WorkspaceStatGrid,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import type { StatTone as WorkspaceStatTone } from '@/components/workspace';
import { dashboard } from '@/routes';

type BackendTone = 'blue' | 'emerald' | 'amber' | 'rose';
type AdminIconKey = 'users' | 'store' | 'packageCheck' | 'walletCards';

type DashboardProps = {
    dashboard: {
        stats: {
            label: string;
            value: string;
            context: string;
            tone: BackendTone;
            icon: AdminIconKey;
        }[];
        orderTrendData: { month: string; orders: number; revenue: number }[];
        adminQueue: {
            key: string;
            type: string;
            title: string;
            owner: string;
            status: string;
            age: string;
            href: string;
        }[];
        activities: {
            title: string;
            detail: string;
            time: string;
        }[];
    };
};

const iconMap: Record<AdminIconKey, LucideIcon> = {
    users: Users,
    store: Store,
    packageCheck: PackageCheck,
    walletCards: WalletCards,
};

const toneMap: Record<BackendTone, WorkspaceStatTone> = {
    blue: 'primary',
    emerald: 'success',
    amber: 'warning',
    rose: 'danger',
};

const orderTrendConfig = {
    orders: { label: 'Order online', color: '#0071e3' },
} satisfies ChartConfig;

const formatNumber = (value: number) =>
    new Intl.NumberFormat('id-ID').format(value);

export default function Dashboard({ dashboard: data }: DashboardProps) {
    const hasOrderActivity = data.orderTrendData.some(
        (item) => item.orders > 0,
    );

    return (
        <>
            <Head title="Dashboard Admin" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Dashboard Admin"
                    description="Pantau antrian moderasi produk, pengajuan penjual, dan tren pesanan online sekolah."
                    actions={
                        <>
                            <WorkspaceHeaderLinkButton href="/admin/products/moderation">
                                Moderasi Produk
                            </WorkspaceHeaderLinkButton>
                            <WorkspaceHeaderLinkButton
                                href="/admin/seller-applications"
                                variant="default"
                            >
                                Pengajuan Penjual
                            </WorkspaceHeaderLinkButton>
                        </>
                    }
                />

                <WorkspaceStatGrid columns={4}>
                    {data.stats.map((stat) => (
                        <WorkspaceStatCard
                            key={stat.label}
                            label={stat.label}
                            value={stat.value}
                            hint={stat.context}
                            icon={iconMap[stat.icon]}
                            tone={toneMap[stat.tone]}
                        />
                    ))}
                </WorkspaceStatGrid>

                <WorkspaceSection
                    title="Antrian Tindakan Admin"
                    description="Moderasi dan pengajuan penjual yang menunggu tinjauan."
                    noPadding
                    headerAction={
                        <div className="flex flex-wrap gap-2">
                            <Button asChild size="sm" variant="outline">
                                <Link href="/admin/products/moderation">
                                    Semua Moderasi
                                </Link>
                            </Button>
                            <Button asChild size="sm" variant="outline">
                                <Link href="/admin/seller-applications">
                                    Semua Pengajuan
                                </Link>
                            </Button>
                        </div>
                    }
                >
                    {data.adminQueue.length === 0 ? (
                        <div className="p-4 sm:p-5">
                            <WorkspaceEmptyState
                                icon={ClipboardCheck}
                                title="Semua antrian sudah ditinjau"
                                description="Saat ini tidak ada produk, ulasan, atau pengajuan penjual yang menunggu keputusanmu."
                            />
                        </div>
                    ) : (
                        <>
                            <div className="divide-y divide-[#d2d2d7]/60 bg-white md:hidden">
                                {data.adminQueue.map((item) => (
                                    <div
                                        key={item.key}
                                        className="space-y-3 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                                                    {item.type}
                                                </p>
                                                <p className="mt-0.5 font-heading font-semibold text-[#1d1d1f]">
                                                    {item.title}
                                                </p>
                                                <p className="mt-0.5 text-xs text-[#6e6e73]">
                                                    Pemilik: {item.owner} ·{' '}
                                                    {item.age}
                                                </p>
                                            </div>
                                            <WorkspaceStatusBadge
                                                tone="warning"
                                                label={item.status}
                                            />
                                        </div>
                                        <Button
                                            asChild
                                            size="sm"
                                            className="w-full rounded-[980px]"
                                        >
                                            <Link href={item.href}>
                                                Tinjau
                                                <ArrowUpRight
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                            </Link>
                                        </Button>
                                    </div>
                                ))}
                            </div>

                            <div className="hidden bg-white md:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Jenis</TableHead>
                                            <TableHead>Nama</TableHead>
                                            <TableHead>Pemilik</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Usia</TableHead>
                                            <TableHead className="text-right">
                                                Aksi
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {data.adminQueue.map((item) => (
                                            <TableRow key={item.key}>
                                                <TableCell className="font-semibold text-[#1d1d1f]">
                                                    {item.type}
                                                </TableCell>
                                                <TableCell>
                                                    {item.title}
                                                </TableCell>
                                                <TableCell className="text-[#6e6e73]">
                                                    {item.owner}
                                                </TableCell>
                                                <TableCell>
                                                    <WorkspaceStatusBadge
                                                        tone="warning"
                                                        label={item.status}
                                                    />
                                                </TableCell>
                                                <TableCell className="text-[#6e6e73]">
                                                    {item.age}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        asChild
                                                        size="sm"
                                                        className="rounded-[980px]"
                                                    >
                                                        <Link href={item.href}>
                                                            Tinjau
                                                            <ArrowUpRight
                                                                className="size-4"
                                                                aria-hidden="true"
                                                            />
                                                        </Link>
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </>
                    )}
                </WorkspaceSection>

                <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
                    <WorkspaceSection
                        title="Berapa Banyak Order Online Per Bulan (8 Bulan Terakhir)?"
                        description="Memantau volume order online yang tercatat untuk pengawasan pembayaran dan pemenuhan."
                    >
                        {!hasOrderActivity ? (
                            <div className="grid h-72 place-items-center text-center text-sm text-[#6e6e73]">
                                Belum ada aktivitas pesanan pada periode ini.
                            </div>
                        ) : (
                            <ChartContainer
                                config={orderTrendConfig}
                                className="aspect-auto h-72 w-full"
                            >
                                <AreaChart
                                    accessibilityLayer
                                    data={data.orderTrendData}
                                    margin={{
                                        left: -18,
                                        right: 12,
                                        top: 12,
                                    }}
                                >
                                    <defs>
                                        <linearGradient
                                            id="admin-orders"
                                            x1="0"
                                            y1="0"
                                            x2="0"
                                            y2="1"
                                        >
                                            <stop
                                                offset="5%"
                                                stopColor="var(--color-orders)"
                                                stopOpacity={0.28}
                                            />
                                            <stop
                                                offset="95%"
                                                stopColor="var(--color-orders)"
                                                stopOpacity={0.02}
                                            />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid vertical={false} />
                                    <XAxis
                                        dataKey="month"
                                        tickLine={false}
                                        axisLine={false}
                                        tickMargin={10}
                                    />
                                    <YAxis
                                        allowDecimals={false}
                                        tickLine={false}
                                        axisLine={false}
                                        width={38}
                                    />
                                    <ChartTooltip
                                        cursor={false}
                                        content={
                                            <ChartTooltipContent
                                                formatter={(value) => (
                                                    <span className="font-mono font-medium">
                                                        {formatNumber(
                                                            Number(value),
                                                        )}{' '}
                                                        pesanan
                                                    </span>
                                                )}
                                            />
                                        }
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="orders"
                                        stroke="var(--color-orders)"
                                        fill="url(#admin-orders)"
                                        strokeWidth={2}
                                    />
                                </AreaChart>
                            </ChartContainer>
                        )}
                    </WorkspaceSection>

                    <WorkspaceSection
                        title="Pengguna Baru Terdaftar"
                        description="Pendaftaran akun terbaru di portal EduCart."
                    >
                        {data.activities.length === 0 ? (
                            <p className="text-sm text-[#6e6e73]">
                                Belum ada pengguna baru terdaftar.
                            </p>
                        ) : (
                            <ul className="divide-y divide-[#d2d2d7]/60">
                                {data.activities.map((activity, index) => (
                                    <li
                                        key={`${activity.detail}-${index}`}
                                        className="py-3.5 first:pt-0 last:pb-0"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <p className="text-sm font-semibold text-[#1d1d1f]">
                                                {activity.title}
                                            </p>
                                            <span className="shrink-0 text-xs font-medium text-[#6e6e73]">
                                                {activity.time}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-sm text-[#6e6e73]">
                                            {activity.detail}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </WorkspaceSection>
                </div>
            </WorkspacePage>
        </>
    );
}

Dashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: dashboard() }],
};
