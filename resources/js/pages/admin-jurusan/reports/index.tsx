import { Head, Link, router } from '@inertiajs/react';
import {
    CalendarDays,
    PackageCheck,
    ReceiptText,
    Users,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
} from '@/components/workspace';

type DailyReport = {
    id: number;
    picket_name: string;
    up_jurusan_name: string;
    total_sold: number;
    total_revenue: number;
    submitted_at: string | null;
};

type Props = {
    filters: { date: string };
    summary: {
        reports: number;
        pickets: number;
        items_sold: number;
        gross_amount: number;
    };
    reports: { data: DailyReport[] };
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatDateTime = (value: string | null) =>
    value
        ? new Date(value).toLocaleString('id-ID', {
              dateStyle: 'medium',
              timeStyle: 'short',
          })
        : '-';

function presetDate(daysAgo: number) {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);

    return d.toISOString().slice(0, 10);
}

export default function AdminJurusanReports({
    filters,
    summary,
    reports,
}: Props) {
    const [date, setDate] = useState(filters.date);
    const [loading, setLoading] = useState(false);

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        setLoading(true);
        router.get(
            '/admin-jurusan/reports',
            { date },
            {
                preserveState: true,
                onFinish: () => setLoading(false),
            },
        );
    };

    const isToday = date === presetDate(0);
    const isYesterday = date === presetDate(1);

    return (
        <WorkspacePage>
            <Head title="Laporan UP Jurusan" />

            <WorkspaceHeader
                title="Laporan UP Jurusan"
                description="Cek laporan harian yang sudah dikirim petugas piket, berisi ringkasan transaksi POS, omzet, dan barang terjual."
                actions={
                    <form
                        onSubmit={submit}
                        className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center"
                    >
                        <div className="flex gap-1.5">
                            <Button
                                type="button"
                                size="sm"
                                variant={isToday ? 'default' : 'outline'}
                                className="min-h-11 flex-1 sm:min-h-9 sm:flex-none"
                                onClick={() => {
                                    const v = presetDate(0);
                                    setDate(v);
                                    router.get(
                                        '/admin-jurusan/reports',
                                        { date: v },
                                        { preserveState: true },
                                    );
                                }}
                            >
                                Hari ini
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={isYesterday ? 'default' : 'outline'}
                                className="min-h-11 flex-1 sm:min-h-9 sm:flex-none"
                                onClick={() => {
                                    const v = presetDate(1);
                                    setDate(v);
                                    router.get(
                                        '/admin-jurusan/reports',
                                        { date: v },
                                        { preserveState: true },
                                    );
                                }}
                            >
                                Kemarin
                            </Button>
                        </div>
                        <div className="flex gap-2">
                            <Input
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                className="sm:w-40"
                                aria-label="Pilih tanggal laporan"
                            />
                            <Button type="submit" disabled={loading}>
                                {loading ? 'Memuat...' : 'Filter'}
                            </Button>
                        </div>
                    </form>
                }
            />

            <WorkspaceStatGrid columns={4}>
                <WorkspaceStatCard
                    label="Laporan Masuk"
                    value={summary.reports}
                    hint={`${summary.reports} laporan pada ${filters.date}`}
                    icon={<ReceiptText className="size-4" />}
                    tone="primary"
                />
                <WorkspaceStatCard
                    label="Piket Melapor"
                    value={summary.pickets}
                    hint="Petugas unik"
                    icon={<Users className="size-4" />}
                    tone="success"
                />
                <WorkspaceStatCard
                    label="Item Terjual"
                    value={summary.items_sold}
                    hint="Total unit terjual"
                    icon={<PackageCheck className="size-4" />}
                    tone="warning"
                />
                <WorkspaceStatCard
                    label="Omzet"
                    value={formatRupiah(summary.gross_amount)}
                    hint="Gross dan komisi"
                    icon={<Wallet className="size-4" />}
                    tone="default"
                />
            </WorkspaceStatGrid>

            <WorkspaceSection
                title="Daftar Laporan Masuk"
                description="Dikirim petugas piket setelah tutup transaksi harian. Klik Detail untuk rincian transaksi."
                headerAction={
                    <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-white px-2.5 py-1 text-xs font-medium text-[#1d1d1f]">
                        <CalendarDays className="size-3.5 text-[#6e6e73]" />
                        {filters.date}
                    </span>
                }
                noPadding
            >
                {reports.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<ReceiptText className="size-5" />}
                        title="Belum ada laporan masuk"
                        description={`Petugas piket belum mengirim laporan pada ${filters.date}.`}
                    />
                ) : (
                    <>
                        <div className="hidden bg-white md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            Petugas Piket
                                        </TableHead>
                                        <TableHead className="px-5">
                                            UP Jurusan
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Dikirim
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Item
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Omzet
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {reports.data.map((report) => (
                                        <TableRow key={report.id}>
                                            <TableCell className="px-5 font-semibold text-[#1d1d1f]">
                                                {report.picket_name}
                                            </TableCell>
                                            <TableCell className="px-5 text-[#6e6e73]">
                                                {report.up_jurusan_name}
                                            </TableCell>
                                            <TableCell className="px-5 text-[#6e6e73]">
                                                {formatDateTime(
                                                    report.submitted_at,
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5 text-right text-[#1d1d1f] tabular-nums">
                                                {report.total_sold} item
                                            </TableCell>
                                            <TableCell className="px-5 text-right font-semibold text-[#1d1d1f] tabular-nums">
                                                {formatRupiah(
                                                    report.total_revenue,
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5 text-right">
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    size="sm"
                                                >
                                                    <Link
                                                        href={`/admin-jurusan/reports/${report.id}`}
                                                    >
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
                            {reports.data.map((report) => (
                                <div key={report.id} className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold text-[#1d1d1f]">
                                                {report.picket_name}
                                            </p>
                                            <p className="truncate text-xs text-[#6e6e73]">
                                                {report.up_jurusan_name} /{' '}
                                                {formatDateTime(
                                                    report.submitted_at,
                                                )}
                                            </p>
                                        </div>
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="outline"
                                            className="min-h-11 shrink-0"
                                        >
                                            <Link
                                                href={`/admin-jurusan/reports/${report.id}`}
                                            >
                                                Detail
                                            </Link>
                                        </Button>
                                    </div>
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="text-[#6e6e73] tabular-nums">
                                            {report.total_sold} item
                                        </span>
                                        <span className="font-semibold text-[#1d1d1f] tabular-nums">
                                            {formatRupiah(report.total_revenue)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

AdminJurusanReports.layout = {
    breadcrumbs: [{ title: 'Laporan', href: '/admin-jurusan/reports' }],
};
