import { Head, Link } from '@inertiajs/react';
import { Banknote, PackageCheck, ReceiptText, Wallet } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatCard,
    WorkspaceStatGrid,
    WorkspaceStatusBadge,
} from '@/components/workspace';

type Report = {
    id: number;
    date: string;
    picket_name: string;
    up_jurusan_name: string;
    total_sold: number;
    total_revenue: number;
    submitted_at: string;
};

type Transaction = {
    id: string;
    code: string;
    total_quantity: number;
    total_amount: number;
    commission_amount: number;
    seller_amount: number;
    created_at: string | null;
    items: {
        id: number;
        product_name: string;
        quantity: number;
        unit_price: number;
        subtotal: number;
    }[];
};

type Props = { report: Report; transactions: Transaction[] };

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

export default function AdminJurusanReportDetail({
    report,
    transactions,
}: Props) {
    const totalCommission = transactions.reduce(
        (a, t) => a + t.commission_amount,
        0,
    );
    const totalSeller = transactions.reduce((a, t) => a + t.seller_amount, 0);

    return (
        <WorkspacePage>
            <Head title={`Detail Laporan ${report.date}`} />

            <WorkspaceHeader
                backHref={`/admin-jurusan/reports?date=${report.date}`}
                backLabel={`Laporan ${report.date}`}
                title="Detail Laporan Piket"
                description={`${report.picket_name} - ${report.date} (dikirim ${formatDateTime(report.submitted_at)})`}
                badge={
                    <WorkspaceStatusBadge
                        tone="info"
                        label={report.up_jurusan_name}
                    />
                }
            />

            <WorkspaceStatGrid columns={3}>
                <WorkspaceStatCard
                    label="Transaksi"
                    value={transactions.length}
                    hint="Transaksi POS"
                    icon={<ReceiptText className="size-4" />}
                    tone="primary"
                />
                <WorkspaceStatCard
                    label="Item Terjual"
                    value={report.total_sold}
                    hint={`Dari ${transactions.length} transaksi`}
                    icon={<PackageCheck className="size-4" />}
                    tone="warning"
                />
                <WorkspaceStatCard
                    label="Omzet"
                    value={formatRupiah(report.total_revenue)}
                    hint="Omzet gross"
                    icon={<Wallet className="size-4" />}
                    tone="success"
                />
            </WorkspaceStatGrid>

            <WorkspaceSection
                title="Transaksi dalam Laporan"
                description="Rincian transaksi POS, komisi UP, dan hak seller."
                headerAction={
                    <div className="flex flex-wrap gap-2 text-xs">
                        <Badge variant="outline">
                            {transactions.length} transaksi
                        </Badge>
                        <WorkspaceStatusBadge
                            tone="info"
                            label={`Komisi ${formatRupiah(totalCommission)}`}
                        />
                        <WorkspaceStatusBadge
                            tone="success"
                            label={`Hak Seller ${formatRupiah(totalSeller)}`}
                        />
                    </div>
                }
                noPadding
            >
                {transactions.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<ReceiptText className="size-5" />}
                        title="Belum ada transaksi"
                        description="Laporan ini belum memiliki transaksi POS."
                    />
                ) : (
                    <>
                        <div className="hidden overflow-x-auto md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            Transaksi
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Qty
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Produk
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Omzet
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Komisi UP
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Hak Seller
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {transactions.map((trx) => (
                                        <TableRow key={trx.id}>
                                            <TableCell className="min-w-44 px-5">
                                                <p className="font-mono text-sm font-semibold text-slate-900">
                                                    {trx.code}
                                                </p>
                                                <p className="text-xs text-slate-600">
                                                    {formatDateTime(
                                                        trx.created_at,
                                                    )}
                                                </p>
                                            </TableCell>
                                            <TableCell className="px-5 text-right tabular-nums text-slate-800">
                                                {trx.total_quantity} item
                                            </TableCell>
                                            <TableCell className="max-w-md min-w-64 px-5 whitespace-normal">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {trx.items.map((item) => (
                                                        <span
                                                            key={item.id}
                                                            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                                                        >
                                                            {item.product_name}{' '}
                                                            x{item.quantity} (
                                                            {formatRupiah(
                                                                item.subtotal,
                                                            )}
                                                            )
                                                        </span>
                                                    ))}
                                                </div>
                                            </TableCell>
                                            <TableCell className="px-5 text-right font-semibold text-slate-900 tabular-nums">
                                                {formatRupiah(trx.total_amount)}
                                            </TableCell>
                                            <TableCell className="px-5 text-right font-medium text-[#004999] tabular-nums">
                                                {formatRupiah(
                                                    trx.commission_amount,
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5 text-right font-medium text-emerald-800 tabular-nums">
                                                {formatRupiah(
                                                    trx.seller_amount,
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="divide-y divide-slate-200 md:hidden">
                            {transactions.map((trx) => (
                                <div key={trx.id} className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="font-mono text-sm font-semibold text-slate-900">
                                                {trx.code}
                                            </p>
                                            <p className="text-xs text-slate-600">
                                                {formatDateTime(trx.created_at)}
                                            </p>
                                        </div>
                                        <span className="text-xs font-medium text-slate-700 tabular-nums">
                                            {trx.total_quantity} item
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {trx.items.map((item) => (
                                            <span
                                                key={item.id}
                                                className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                                            >
                                                {item.product_name} x
                                                {item.quantity}
                                            </span>
                                        ))}
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 text-center">
                                        <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                                            <p className="text-xs text-slate-600">
                                                Omzet
                                            </p>
                                            <p className="mt-0.5 text-xs font-semibold text-slate-900 tabular-nums">
                                                {formatRupiah(trx.total_amount)}
                                            </p>
                                        </div>
                                        <div className="rounded-lg border border-[#BCE0FF] bg-[#EDF4FC] p-2">
                                            <p className="text-xs text-[#004999]">
                                                Komisi
                                            </p>
                                            <p className="mt-0.5 text-xs font-semibold text-[#004999] tabular-nums">
                                                {formatRupiah(
                                                    trx.commission_amount,
                                                )}
                                            </p>
                                        </div>
                                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2">
                                            <p className="text-xs text-emerald-800">
                                                Seller
                                            </p>
                                            <p className="mt-0.5 text-xs font-semibold text-emerald-800 tabular-nums">
                                                {formatRupiah(
                                                    trx.seller_amount,
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-col gap-2 border-t border-slate-200 bg-slate-50 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-slate-700">
                                Ringkasan:{' '}
                                <span className="font-semibold text-slate-900">
                                    {transactions.length} transaksi
                                </span>{' '}
                                / {report.total_sold} item
                            </p>
                            <div className="flex flex-wrap gap-2">
                                <Badge variant="outline" className="bg-white">
                                    Omzet {formatRupiah(report.total_revenue)}
                                </Badge>
                                <WorkspaceStatusBadge
                                    tone="info"
                                    label={`Komisi ${formatRupiah(totalCommission)}`}
                                />
                                <WorkspaceStatusBadge
                                    tone="success"
                                    label={`Hak Seller ${formatRupiah(totalSeller)}`}
                                />
                            </div>
                        </div>
                    </>
                )}
            </WorkspaceSection>

            <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-center gap-2 text-sm text-slate-700">
                    <Banknote className="size-4 shrink-0 text-slate-600" />
                    Laporan otomatis dibuat dari POS setelah petugas piket
                    melakukan tutup harian.
                </p>
                <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="min-h-11 shrink-0 sm:min-h-9"
                >
                    <Link href="/admin-jurusan/reports">
                        Lihat Laporan Lain
                    </Link>
                </Button>
            </div>
        </WorkspacePage>
    );
}

AdminJurusanReportDetail.layout = {
    breadcrumbs: [
        { title: 'Laporan', href: '/admin-jurusan/reports' },
        { title: 'Detail', href: '#' },
    ],
};
