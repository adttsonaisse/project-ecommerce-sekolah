import { Head, Link, router } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    ArrowUpRight,
    ClipboardCheck,
    FileChartColumn,
    PackageCheck,
    Store,
    Users,
    WalletCards,
} from 'lucide-react';
import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { ExportDialog, PDF_OR_EXCEL } from '@/components/export-dialog';
import type { ExportSection, ExportValues } from '@/components/export-dialog';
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
import { downloadReportCsv, printReportPdf } from '@/lib/report-file';
import type { ReportTable } from '@/lib/report-file';
import { dashboard } from '@/routes';

type BackendTone = 'blue' | 'emerald' | 'amber' | 'rose';
type AdminIconKey = 'users' | 'store' | 'packageCheck' | 'walletCards';

const REPORT_PERIODS = {
    week: 'Minggu ini',
    month: 'Bulan ini',
    semester: '6 bulan terakhir',
};

const EXPORT_SECTIONS: ExportSection[] = [
    {
        key: 'period',
        label: 'Periode',
        type: 'pill',
        initial: 'month',
        options: Object.entries(REPORT_PERIODS).map(([value, label]) => ({
            value,
            label,
        })),
    },
    {
        key: 'include',
        label: 'Yang disertakan',
        type: 'check',
        options: [
            { value: 'departments', label: 'Penjualan per UP Jurusan' },
            { value: 'sellers', label: 'Penjual teratas' },
            { value: 'products', label: 'Produk teratas' },
            { value: 'orders', label: 'Pesanan & pembatalan' },
            { value: 'sanctions', label: 'Sanksi diberikan' },
            { value: 'users', label: 'Pengguna & penjual baru' },
        ],
    },
    PDF_OR_EXCEL,
];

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
    orders: { label: 'Order online', color: '#4F46E5' },
} satisfies ChartConfig;

const formatNumber = (value: number) =>
    new Intl.NumberFormat('id-ID').format(value);

export default function Dashboard({ dashboard: data }: DashboardProps) {
    const [exportOpen, setExportOpen] = useState(false);

    const exportReport = (values: ExportValues) => {
        const period = values.period[0] as keyof typeof REPORT_PERIODS;

        router.reload({
            only: ['report'],
            data: { period },
            preserveUrl: true,
            onSuccess: (page) => {
                const report = page.props.report as Record<string, ReportTable>;
                const tables = values.include.map((key) => report[key]);

                if (values.format[0] === 'pdf') {
                    printReportPdf(
                        'Laporan SmeCart',
                        REPORT_PERIODS[period],
                        tables,
                    );
                } else {
                    downloadReportCsv(`laporan-smecart-${period}`, tables);
                }
            },
        });
    };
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
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setExportOpen(true)}
                            >
                                <FileChartColumn
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Ekspor laporan
                            </Button>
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

                <ExportDialog
                    open={exportOpen}
                    onOpenChange={setExportOpen}
                    title="Ekspor laporan"
                    description="Ringkasan sekolah untuk rapat atau arsip"
                    icon={FileChartColumn}
                    sections={EXPORT_SECTIONS}
                    submitLabel={(values) =>
                        values.format[0] === 'pdf'
                            ? 'Ekspor PDF'
                            : 'Ekspor Excel'
                    }
                    onExport={exportReport}
                />

                <WorkspaceStatGrid columns={4}>
                    {data.stats.map((stat, index) => (
                        <WorkspaceStatCard
                            key={stat.label}
                            label={stat.label}
                            value={stat.value}
                            hint={stat.context}
                            icon={iconMap[stat.icon]}
                            tone={toneMap[stat.tone]}
                            highlight={index === 0}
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
                            <div className="divide-y divide-line/60 bg-canvas md:hidden">
                                {data.adminQueue.map((item) => (
                                    <div
                                        key={item.key}
                                        className="space-y-3 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-[11px] font-bold tracking-[1px] text-subtle uppercase">
                                                    {item.type}
                                                </p>
                                                <p className="mt-0.5 font-heading font-extrabold text-ink">
                                                    {item.title}
                                                </p>
                                                <p className="mt-0.5 text-xs text-subtle">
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
                                            className="w-full rounded-full"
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

                            <div className="hidden bg-canvas md:block">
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
                                                <TableCell className="font-semibold text-ink">
                                                    {item.type}
                                                </TableCell>
                                                <TableCell>
                                                    {item.title}
                                                </TableCell>
                                                <TableCell className="text-subtle">
                                                    {item.owner}
                                                </TableCell>
                                                <TableCell>
                                                    <WorkspaceStatusBadge
                                                        tone="warning"
                                                        label={item.status}
                                                    />
                                                </TableCell>
                                                <TableCell className="text-subtle">
                                                    {item.age}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <Button
                                                        asChild
                                                        size="sm"
                                                        className="rounded-full"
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
                            <div className="grid h-72 place-items-center text-center text-sm text-subtle">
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
                        description="Pendaftaran akun terbaru di portal SmeCart."
                    >
                        {data.activities.length === 0 ? (
                            <p className="text-sm text-subtle">
                                Belum ada pengguna baru terdaftar.
                            </p>
                        ) : (
                            <ul className="divide-y divide-line/60">
                                {data.activities.map((activity, index) => (
                                    <li
                                        key={`${activity.detail}-${index}`}
                                        className="py-3.5 first:pt-0 last:pb-0"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <p className="text-sm font-semibold text-ink">
                                                {activity.title}
                                            </p>
                                            <span className="shrink-0 text-xs font-medium text-subtle">
                                                {activity.time}
                                            </span>
                                        </div>
                                        <p className="mt-1 text-sm text-subtle">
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
