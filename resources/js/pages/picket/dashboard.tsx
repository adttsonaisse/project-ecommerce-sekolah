import { Head, Link, usePage } from '@inertiajs/react';
import {
    Banknote,
    CheckCircle2,
    FileText,
    Package,
    ReceiptText,
    ShoppingCart,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspaceHeaderLinkButton,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatCard,
    WorkspaceStatGrid,
    WorkspaceStatusBadge,
} from '@/components/workspace';

type PosProduct = {
    id: number;
    product_name: string;
    available_quantity: number;
};

type DailyReportTransaction = {
    id: number;
    code: string;
    receipt_url: string;
    total_quantity: number;
    total_amount: number;
    commission_amount: number;
    seller_amount: number;
};

type Consignment = {
    id: number;
    seller_name: string;
    product_name: string;
    requested_quantity: number;
    received_quantity: number;
    sold_quantity: number;
    status: { code: string; label: string };
};

type Props = {
    up_jurusan: { id: number; name: string } | null;
    pos_products: PosProduct[];
    consignments: Consignment[];
    daily_report: {
        date: string;
        status: { code: 'open' | 'submitted'; label: string };
        total_sold: number;
        total_revenue: number;
        submitted_at?: string | null;
        items: DailyReportTransaction[];
    };
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatTime = (value: string) =>
    new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));

export default function PicketDashboard({
    up_jurusan,
    pos_products,
    consignments,
    daily_report,
}: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const isSubmitted = daily_report.status.code === 'submitted';
    const lowStock = pos_products.filter(
        (product) => product.available_quantity <= 3,
    );
    const awaitingReceive = consignments.filter(
        (consignment) =>
            consignment.status.code === 'approved' &&
            consignment.received_quantity < consignment.requested_quantity,
    );

    const sellerShareTotal = daily_report.items.reduce(
        (total, item) => total + item.seller_amount,
        0,
    );
    const commissionTotal = daily_report.items.reduce(
        (total, item) => total + item.commission_amount,
        0,
    );

    return (
        <WorkspacePage>
            <Head title="Dashboard Piket" />

            <WorkspaceHeader
                title="Dashboard Petugas Piket"
                description={`Kelola penerimaan barang, transaksi POS, dan laporan harian untuk ${up_jurusan?.name ?? 'UP Jurusan'}.`}
                badge={
                    <WorkspaceStatusBadge
                        tone={isSubmitted ? 'success' : 'info'}
                        label={
                            isSubmitted
                                ? 'POS Hari Ini Ditutup'
                                : (up_jurusan?.name ?? 'UP Jurusan')
                        }
                    />
                }
                actions={
                    !isSubmitted ? (
                        <>
                            <WorkspaceHeaderLinkButton
                                href="/picket/reports"
                                variant="outline"
                            >
                                <FileText className="size-4" />
                                Kirim Laporan
                            </WorkspaceHeaderLinkButton>
                            <WorkspaceHeaderLinkButton href="/picket/pos">
                                <ShoppingCart className="size-4" />
                                Buka POS
                            </WorkspaceHeaderLinkButton>
                        </>
                    ) : undefined
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={flash.error}
            />

            {isSubmitted && daily_report.submitted_at && (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                    <CheckCircle2 className="size-4 text-emerald-700" />
                    <AlertTitle>Laporan Harian Sudah Dikirim</AlertTitle>
                    <AlertDescription className="text-emerald-800">
                        Dikirim pukul {formatTime(daily_report.submitted_at)}.
                        Transaksi POS baru untuk hari ini sudah ditutup.
                    </AlertDescription>
                </Alert>
            )}

            <WorkspaceStatGrid columns={4}>
                <WorkspaceStatCard
                    label="Status Laporan"
                    value={daily_report.status.label}
                    hint={isSubmitted ? 'Sudah dikirim' : 'Masih terbuka'}
                    icon={<FileText className="size-4" />}
                    tone={isSubmitted ? 'success' : 'warning'}
                    href="/picket/reports"
                />
                <WorkspaceStatCard
                    label="Transaksi Hari Ini"
                    value={daily_report.items.length}
                    hint="Nota POS tercatat"
                    icon={<ReceiptText className="size-4" />}
                    tone="primary"
                    href="/picket/reports"
                />
                <WorkspaceStatCard
                    label="Item Terjual"
                    value={daily_report.total_sold}
                    hint="Total unit keluar"
                    icon={<Package className="size-4" />}
                    tone="default"
                />
                <WorkspaceStatCard
                    label="Omzet POS Hari Ini"
                    value={formatRupiah(daily_report.total_revenue)}
                    hint="Gross dan komisi titipan"
                    icon={<Banknote className="size-4" />}
                    tone="success"
                />
            </WorkspaceStatGrid>

            <section className="grid gap-6 lg:grid-cols-3">
                <Panel
                    title="Menunggu Diterima"
                    actionLabel="Ke Penerimaan"
                    actionHref="/picket/receiving"
                    count={awaitingReceive.length}
                >
                    {awaitingReceive.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                            <p className="text-sm font-medium text-slate-800">
                                Semua barang sudah diterima
                            </p>
                            <p className="mt-1 text-xs leading-5 text-slate-600">
                                Tidak ada permintaan titip disetujui yang
                                menunggu penerimaan fisik.
                            </p>
                        </div>
                    ) : (
                        awaitingReceive
                            .slice(0, 5)
                            .map((item) => (
                                <Row
                                    key={item.id}
                                    label={item.product_name}
                                    value={`${item.received_quantity}/${item.requested_quantity} item`}
                                    href="/picket/receiving"
                                    ariaLabel={`Terima ${item.product_name}`}
                                />
                            ))
                    )}
                </Panel>

                <Panel
                    title="Perhatian Stok"
                    actionLabel="Buka POS"
                    actionHref="/picket/pos"
                    count={lowStock.length}
                >
                    {lowStock.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                            <p className="text-sm font-medium text-slate-800">
                                Tidak ada stok menipis
                            </p>
                            <p className="mt-1 text-xs leading-5 text-slate-600">
                                Semua produk masih memiliki stok di atas 3 item.
                            </p>
                        </div>
                    ) : (
                        lowStock
                            .slice(0, 5)
                            .map((product) => (
                                <Row
                                    key={product.id}
                                    label={product.product_name}
                                    value={`Stok ${product.available_quantity}`}
                                    tone="warning"
                                />
                            ))
                    )}
                </Panel>

                <Panel
                    title="Nota Terbaru"
                    count={daily_report.items.length}
                >
                    {daily_report.items.length === 0 ? (
                        <WorkspaceEmptyState
                            icon={<ReceiptText className="size-5" />}
                            title="Belum ada transaksi"
                            description="Nota POS hari ini akan muncul di sini setelah penjualan dicatat."
                        />
                    ) : (
                        daily_report.items
                            .slice(0, 5)
                            .map((item) => (
                                <Row
                                    key={item.id}
                                    label={item.code}
                                    value={`${item.total_quantity} item`}
                                    href={item.receipt_url}
                                    ariaLabel={`Lihat nota ${item.code}`}
                                />
                            ))
                    )}
                </Panel>
            </section>

            <WorkspaceSection
                title="Ringkasan Setoran Hari Ini"
                description="Rincian transaksi yang masuk ke laporan piket dan dihitung otomatis dari POS."
            >
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Metric
                        label="Omzet POS"
                        value={formatRupiah(daily_report.total_revenue)}
                    />
                    <Metric
                        label="Hak Seller Titipan"
                        value={formatRupiah(sellerShareTotal)}
                    />
                    <Metric
                        label="Pendapatan UP"
                        value={formatRupiah(commissionTotal)}
                    />
                    <Metric
                        label="Jumlah Nota"
                        value={`${daily_report.items.length} transaksi`}
                    />
                </div>
            </WorkspaceSection>
        </WorkspacePage>
    );
}

PicketDashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: '/picket/dashboard' }],
};

function Panel({
    title,
    children,
    actionLabel,
    actionHref,
    count,
}: {
    title: string;
    children: ReactNode;
    actionLabel?: string;
    actionHref?: string;
    count?: number;
}) {
    return (
        <WorkspaceSection
            title={
                <span className="flex items-center gap-2">
                    <span>{title}</span>
                    {typeof count === 'number' && (
                        <Badge variant="secondary" className="tabular-nums">
                            {count}
                        </Badge>
                    )}
                </span>
            }
            headerAction={
                actionHref && actionLabel ? (
                    <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="min-h-11 text-xs sm:min-h-9"
                    >
                        <Link href={actionHref}>{actionLabel}</Link>
                    </Button>
                ) : undefined
            }
        >
            <div className="space-y-2.5">{children}</div>
        </WorkspaceSection>
    );
}

function Row({
    label,
    value,
    href,
    tone,
    ariaLabel,
}: {
    label: string;
    value: string;
    href?: string;
    tone?: 'warning';
    ariaLabel?: string;
}) {
    const content = (
        <>
            <span className="line-clamp-1 font-medium text-slate-900">
                {label}
            </span>
            <WorkspaceStatusBadge
                tone={tone === 'warning' ? 'warning' : 'neutral'}
                label={value}
                className="shrink-0"
            />
        </>
    );

    const className =
        'flex min-h-11 items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm transition-colors hover:border-[#BCE0FF] hover:bg-[#EDF4FC]/60';

    return href ? (
        <Link href={href} aria-label={ariaLabel || label} className={className}>
            {content}
        </Link>
    ) : (
        <div className={className}>{content}</div>
    );
}

function Metric({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium tracking-wide text-slate-600 uppercase">
                {label}
            </p>
            <p className="mt-1.5 text-lg font-bold break-words text-slate-900 tabular-nums">
                {value}
            </p>
        </div>
    );
}
