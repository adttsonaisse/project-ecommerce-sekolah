import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    Banknote,
    ClipboardCheck,
    FileCheck2,
    Inbox,
    PackageCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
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
import { cn } from '@/lib/utils';

type Dashboard = {
    today_sales: number;
    pending_requests: number;
    awaiting_receive: number;
    report_status: {
        code: 'no_picket' | 'not_submitted' | 'submitted';
        label: string;
        picket_name: string | null;
        submitted_at: string | null;
    };
    recent_requests: {
        id: number;
        seller_name: string;
        product_name: string;
        up_jurusan_name: string;
        requested_quantity: number;
        href: string;
        status: { code: string; label: string };
    }[];
};

type Props = { dashboard: Dashboard };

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

export default function AdminJurusanDashboard({ dashboard }: Props) {
    const reportTone =
        dashboard.report_status.code === 'submitted'
            ? 'success'
            : dashboard.report_status.code === 'not_submitted'
              ? 'warning'
              : 'neutral';

    return (
        <WorkspacePage>
            <Head title="Dashboard Admin Jurusan" />

            <WorkspaceHeader
                title="Dashboard UP Jurusan"
                description="Tinjau penjualan hari ini, titipan yang menunggu persetujuan, penerimaan fisik, dan laporan piket."
                actions={
                    <>
                        <WorkspaceHeaderLinkButton
                            href="/admin-jurusan/reports"
                            variant="outline"
                        >
                            Lihat Laporan
                        </WorkspaceHeaderLinkButton>
                        <WorkspaceHeaderLinkButton href="/admin-jurusan/consignments">
                            Tinjau Titipan
                            <ArrowRight className="size-4" />
                        </WorkspaceHeaderLinkButton>
                    </>
                }
            />

            <WorkspaceStatGrid columns={4}>
                <WorkspaceStatCard
                    label="Penjualan UP Hari Ini"
                    value={formatRupiah(dashboard.today_sales)}
                    hint="Omzet gross dan komisi titipan"
                    icon={<Banknote className="size-4" />}
                    tone="primary"
                    href="/admin-jurusan/reports"
                />
                <WorkspaceStatCard
                    label="Menunggu Persetujuan"
                    value={dashboard.pending_requests}
                    hint="Butuh aksi admin jurusan"
                    icon={<ClipboardCheck className="size-4" />}
                    tone={
                        dashboard.pending_requests > 0 ? 'warning' : 'default'
                    }
                    href="/admin-jurusan/consignments"
                />
                <WorkspaceStatCard
                    label="Menunggu Diterima"
                    value={dashboard.awaiting_receive}
                    hint="Sudah disetujui, belum diterima piket"
                    icon={<PackageCheck className="size-4" />}
                    tone={
                        dashboard.awaiting_receive > 0 ? 'primary' : 'default'
                    }
                    href="/admin-jurusan/consignments"
                />
                <WorkspaceStatCard
                    label="Laporan Hari Ini"
                    value={dashboard.report_status.label}
                    hint={
                        dashboard.report_status.picket_name ??
                        'Belum ada piket bertugas'
                    }
                    icon={<FileCheck2 className="size-4" />}
                    tone={
                        dashboard.report_status.code === 'submitted'
                            ? 'success'
                            : dashboard.report_status.code === 'not_submitted'
                              ? 'warning'
                              : 'default'
                    }
                    href="/admin-jurusan/reports"
                />
            </WorkspaceStatGrid>

            <div
                className={cn(
                    'flex flex-col gap-4 rounded-[12px] border-l-4 bg-[#f5f5f7] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5',
                    dashboard.report_status.code === 'submitted'
                        ? 'border-l-[#34c759]'
                        : dashboard.report_status.code === 'not_submitted'
                          ? 'border-l-[#ff9500]'
                          : 'border-l-[#0071e3]',
                )}
            >
                <div className="flex items-start gap-3">
                    <span
                        className={cn(
                            'grid size-10 shrink-0 place-items-center rounded-[8px]',
                            dashboard.report_status.code === 'submitted'
                                ? 'bg-[#34c759]/12 text-[#1b7432]'
                                : dashboard.report_status.code ===
                                    'not_submitted'
                                  ? 'bg-[#ff9500]/12 text-[#9a5500]'
                                  : 'bg-[#0071e3]/10 text-[#0071e3]',
                        )}
                    >
                        <FileCheck2 className="size-5" />
                    </span>
                    <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#1d1d1f]">
                                Status Laporan Hari Ini
                            </p>
                            <WorkspaceStatusBadge
                                tone={reportTone}
                                label={dashboard.report_status.label}
                            />
                        </div>
                        <p className="text-sm leading-6 text-[#6e6e73]">
                            {dashboard.report_status.code === 'submitted' &&
                            dashboard.report_status.submitted_at
                                ? `${dashboard.report_status.picket_name} mengirim laporan pukul ${formatTime(dashboard.report_status.submitted_at)}.`
                                : dashboard.report_status.code ===
                                    'not_submitted'
                                  ? `${dashboard.report_status.picket_name} belum mengirim laporan hari ini. Segera ingatkan piket untuk tutup harian.`
                                  : 'Belum ada piket yang ditugaskan ke UP Jurusan. Buat akun piket di halaman UP Jurusan agar operasional dapat berjalan.'}
                        </p>
                    </div>
                </div>
                <Button
                    asChild
                    variant={
                        dashboard.report_status.code === 'submitted'
                            ? 'outline'
                            : 'default'
                    }
                    className="min-h-11 w-full shrink-0 sm:min-h-9 sm:w-auto"
                >
                    <Link href="/admin-jurusan/reports">Buka Laporan</Link>
                </Button>
            </div>

            <WorkspaceSection
                title="Tindakan Titipan Terbaru"
                description="Permintaan pending terlama ditampilkan lebih dahulu agar SLA terjaga."
                headerAction={
                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="min-h-11 sm:min-h-9"
                    >
                        <Link href="/admin-jurusan/consignments">
                            Lihat Semua
                        </Link>
                    </Button>
                }
                noPadding
            >
                {dashboard.recent_requests.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<Inbox className="size-5" />}
                        title="Belum ada permintaan titip barang"
                        description="Permintaan seller akan muncul di sini setelah mereka mengajukan titip ke UP Jurusan."
                    />
                ) : (
                    <>
                        <div className="hidden bg-white md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            Produk
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Seller
                                        </TableHead>
                                        <TableHead className="px-5">
                                            UP
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Qty
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Status
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {dashboard.recent_requests.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="px-5 font-medium text-[#1d1d1f]">
                                                {item.product_name}
                                            </TableCell>
                                            <TableCell className="px-5 text-[#6e6e73]">
                                                {item.seller_name}
                                            </TableCell>
                                            <TableCell className="px-5 text-[#6e6e73]">
                                                {item.up_jurusan_name}
                                            </TableCell>
                                            <TableCell className="px-5 text-right text-[#1d1d1f] tabular-nums">
                                                {item.requested_quantity} item
                                            </TableCell>
                                            <TableCell className="px-5">
                                                <WorkspaceStatusBadge
                                                    status={item.status.code}
                                                    label={item.status.label}
                                                />
                                            </TableCell>
                                            <TableCell className="px-5 text-right">
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    variant="outline"
                                                    className="min-h-11 sm:min-h-9"
                                                >
                                                    <Link href={item.href}>
                                                        Detail
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="divide-y divide-[#d2d2d7]/60 bg-white md:hidden">
                            {dashboard.recent_requests.map((item) => (
                                <Link
                                    key={item.id}
                                    href={item.href}
                                    className="flex flex-col gap-3 p-4 transition-colors hover:bg-[#f5f5f7]"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold text-[#1d1d1f]">
                                                {item.product_name}
                                            </p>
                                            <p className="truncate text-xs text-[#6e6e73]">
                                                {item.seller_name} /{' '}
                                                {item.up_jurusan_name}
                                            </p>
                                        </div>
                                        <WorkspaceStatusBadge
                                            status={item.status.code}
                                            label={item.status.label}
                                        />
                                    </div>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-medium text-[#1d1d1f] tabular-nums">
                                            {item.requested_quantity} item
                                        </span>
                                        <span className="font-semibold text-[#0071e3]">
                                            Lihat detail
                                        </span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </>
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

AdminJurusanDashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: '/admin-jurusan/dashboard' }],
};
