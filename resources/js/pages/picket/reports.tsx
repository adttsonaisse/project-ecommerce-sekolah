import { Form, Head, Link } from '@inertiajs/react';
import {
    CheckCircle2,
    FileText,
    Loader2,
    ReceiptText,
    Search,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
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
    WorkspaceStatusBadge,
} from '@/components/workspace';

type DailyReportItem = {
    id: number;
    code: string;
    receipt_url: string;
    sold_at: string | null;
    total_quantity: number;
    total_amount: number;
    commission_amount: number;
    seller_amount: number;
    products: {
        product_name: string;
        source: string;
        quantity: number;
        unit_price: number;
        subtotal: number;
    }[];
};

type Props = {
    errors?: {
        report?: string;
    };
    daily_report: {
        date: string;
        total_sold: number;
        total_revenue: number;
        submitted_at: string | null;
        items: DailyReportItem[];
    };
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatDateTime = (value: string | null) =>
    value ? new Date(value).toLocaleString('id-ID') : '-';

export default function PicketReports({ errors, daily_report }: Props) {
    const [q, setQ] = useState('');
    const filtered = useMemo(() => {
        const kw = q.trim().toLowerCase();

        if (!kw) {
            return daily_report.items;
        }

        return daily_report.items.filter(
            (it) =>
                it.code.toLowerCase().includes(kw) ||
                it.products.some((p) =>
                    p.product_name.toLowerCase().includes(kw),
                ),
        );
    }, [daily_report.items, q]);

    const isSubmitted = Boolean(daily_report.submitted_at);

    return (
        <WorkspacePage>
            <Head title="Laporan Piket" />

            <WorkspaceHeader
                title="Laporan Penjualan Harian"
                description="Daftar transaksi POS hari ini. Setelah laporan dikirim, POS hari ini otomatis ditutup."
                badge={
                    <WorkspaceStatusBadge
                        tone={isSubmitted ? 'success' : 'info'}
                        label={
                            isSubmitted
                                ? `Dikirim (${daily_report.date})`
                                : daily_report.date
                        }
                    />
                }
                actions={
                    isSubmitted ? undefined : daily_report.items.length ===
                      0 ? (
                        <Button type="button" disabled>
                            <ReceiptText className="size-4" />
                            Belum ada transaksi
                        </Button>
                    ) : (
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <Button className="font-semibold">
                                    <ReceiptText className="size-4" />
                                    Kirim Laporan Harian
                                </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent className="bg-white">
                                <AlertDialogHeader>
                                    <AlertDialogTitle>
                                        Kirim laporan harian?
                                    </AlertDialogTitle>
                                    <AlertDialogDescription className="leading-6">
                                        Laporan untuk{' '}
                                        <span className="font-semibold text-[#1d1d1f]">
                                            {daily_report.date}
                                        </span>{' '}
                                        akan dikunci. Total{' '}
                                        <span className="font-semibold text-[#1d1d1f]">
                                            {daily_report.items.length}{' '}
                                            transaksi (
                                            {formatRupiah(
                                                daily_report.total_revenue,
                                            )}
                                            )
                                        </span>{' '}
                                        akan direkam. Setelah dikirim, POS hari
                                        ini tidak bisa mencatat penjualan baru.
                                    </AlertDialogDescription>
                                </AlertDialogHeader>
                                <Form
                                    action="/picket/up-jurusan/report"
                                    method="post"
                                    disableWhileProcessing
                                >
                                    {({ processing }) => (
                                        <AlertDialogFooter className="gap-2 sm:gap-3">
                                            <AlertDialogCancel asChild>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    disabled={processing}
                                                >
                                                    Batal
                                                </Button>
                                            </AlertDialogCancel>
                                            <Button
                                                type="submit"
                                                disabled={processing}
                                            >
                                                {processing ? (
                                                    <Loader2 className="size-4 animate-spin" />
                                                ) : (
                                                    <ReceiptText className="size-4" />
                                                )}
                                                {processing
                                                    ? 'Mengirim...'
                                                    : 'Ya, Kirim Laporan'}
                                            </Button>
                                        </AlertDialogFooter>
                                    )}
                                </Form>
                            </AlertDialogContent>
                        </AlertDialog>
                    )
                }
            />

            {errors?.report && (
                <Alert variant="destructive">
                    <AlertTitle>Gagal membuat laporan</AlertTitle>
                    <AlertDescription>{errors.report}</AlertDescription>
                </Alert>
            )}

            {isSubmitted && (
                <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                    <CheckCircle2 className="size-4 text-emerald-700" />
                    <AlertTitle>Laporan sudah dikunci</AlertTitle>
                    <AlertDescription className="text-emerald-800">
                        Dikirim {formatDateTime(daily_report.submitted_at)} -{' '}
                        {daily_report.items.length} transaksi - Omzet{' '}
                        {formatRupiah(daily_report.total_revenue)}
                    </AlertDescription>
                </Alert>
            )}

            <WorkspaceStatGrid columns={2}>
                <WorkspaceStatCard
                    label="Total Item Terjual"
                    value={daily_report.total_sold}
                    hint="Unit keluar melalui POS"
                    icon={<FileText className="size-4" />}
                    tone="primary"
                />
                <WorkspaceStatCard
                    label="Total Omzet"
                    value={formatRupiah(daily_report.total_revenue)}
                    hint="Gross sebelum pembagian komisi"
                    icon={<ReceiptText className="size-4" />}
                    tone="success"
                />
            </WorkspaceStatGrid>

            <WorkspaceSection
                title="Transaksi Laporan"
                description={`${filtered.length} dari ${daily_report.items.length} transaksi${q ? ` untuk "${q}"` : ''}`}
                headerAction={
                    <div className="relative w-full sm:w-72">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6e6e73]" />
                        <Input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Cari kode nota atau produk..."
                            className="pr-10 pl-9"
                            aria-label="Cari transaksi laporan"
                        />
                        {q && (
                            <button
                                type="button"
                                onClick={() => setQ('')}
                                className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-[6px] text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                                aria-label="Hapus pencarian"
                            >
                                <X className="size-4" />
                            </button>
                        )}
                    </div>
                }
                noPadding
            >
                {daily_report.items.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<ReceiptText className="size-5" />}
                        title="Belum ada data untuk dilaporkan"
                        description="Catat penjualan di POS dulu. Setelah ada transaksi, tombol kirim laporan akan aktif."
                        action={{ label: 'Buka POS', href: '/picket/pos' }}
                    />
                ) : filtered.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<Search className="size-5" />}
                        title="Tidak ada hasil"
                        description={`Tidak ada transaksi dengan kata kunci "${q}".`}
                    />
                ) : (
                    <>
                        <div className="hidden bg-white md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            Transaksi
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Produk
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Item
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
                                        <TableHead className="px-5 text-right">
                                            Nota
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filtered.map((item) => (
                                        <TableRow key={item.code}>
                                            <TableCell className="min-w-44 px-5 whitespace-normal">
                                                <p className="font-mono font-semibold text-[#1d1d1f]">
                                                    {item.code}
                                                </p>
                                                <p className="text-xs text-[#6e6e73]">
                                                    {formatDateTime(
                                                        item.sold_at,
                                                    )}
                                                </p>
                                            </TableCell>
                                            <TableCell className="min-w-64 px-5">
                                                <div className="space-y-1.5">
                                                    {item.products.map(
                                                        (product) => (
                                                            <div
                                                                key={`${item.code}-${product.product_name}-${product.source}`}
                                                                className="rounded-[8px] bg-[#f5f5f7] p-2"
                                                            >
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <p className="text-sm font-medium text-[#1d1d1f]">
                                                                        {
                                                                            product.product_name
                                                                        }
                                                                    </p>
                                                                    <WorkspaceStatusBadge
                                                                        tone={
                                                                            product.source ===
                                                                            'Produk UP'
                                                                                ? 'info'
                                                                                : 'success'
                                                                        }
                                                                        label={
                                                                            product.source
                                                                        }
                                                                    />
                                                                </div>
                                                                <p className="mt-1 text-xs text-[#6e6e73] tabular-nums">
                                                                    {
                                                                        product.quantity
                                                                    }{' '}
                                                                    x{' '}
                                                                    {formatRupiah(
                                                                        product.unit_price,
                                                                    )}{' '}
                                                                    ={' '}
                                                                    {formatRupiah(
                                                                        product.subtotal,
                                                                    )}
                                                                </p>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="px-5 text-right text-sm text-[#1d1d1f] tabular-nums">
                                                {item.total_quantity} item
                                            </TableCell>
                                            <TableCell className="px-5 text-right font-semibold text-[#1d1d1f] tabular-nums">
                                                {formatRupiah(
                                                    item.total_amount,
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5 text-right font-semibold text-[#0071e3] tabular-nums">
                                                {formatRupiah(
                                                    item.commission_amount,
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5 text-right font-semibold text-[#1b7432] tabular-nums">
                                                {formatRupiah(
                                                    item.seller_amount,
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5 text-right">
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    variant="outline"
                                                >
                                                    <Link
                                                        href={item.receipt_url}
                                                    >
                                                        <ReceiptText className="size-4" />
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
                            {filtered.map((item) => (
                                <div key={item.code} className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <p className="font-mono font-semibold text-[#1d1d1f]">
                                                {item.code}
                                            </p>
                                            <p className="text-xs text-[#6e6e73]">
                                                {formatDateTime(item.sold_at)}
                                            </p>
                                        </div>
                                        <Badge variant="outline">
                                            {item.total_quantity} item
                                        </Badge>
                                    </div>
                                    <div className="space-y-2">
                                        {item.products.map((p) => (
                                            <div
                                                key={p.product_name + p.source}
                                                className="rounded-[8px] bg-[#f5f5f7] p-3"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <p className="truncate text-sm font-medium text-[#1d1d1f]">
                                                        {p.product_name}
                                                    </p>
                                                    <WorkspaceStatusBadge
                                                        tone={
                                                            p.source ===
                                                            'Produk UP'
                                                                ? 'info'
                                                                : 'success'
                                                        }
                                                        label={p.source}
                                                    />
                                                </div>
                                                <p className="mt-1 text-xs text-[#6e6e73] tabular-nums">
                                                    {p.quantity} x{' '}
                                                    {formatRupiah(p.unit_price)}{' '}
                                                    = {formatRupiah(p.subtotal)}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="grid grid-cols-3 gap-2 rounded-[8px] bg-[#f5f5f7] p-3 text-center">
                                        <div>
                                            <p className="text-xs text-[#6e6e73]">
                                                Omzet
                                            </p>
                                            <p className="mt-0.5 text-xs font-semibold text-[#1d1d1f] tabular-nums">
                                                {formatRupiah(
                                                    item.total_amount,
                                                )}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-[#6e6e73]">
                                                Komisi UP
                                            </p>
                                            <p className="mt-0.5 text-xs font-semibold text-[#0071e3] tabular-nums">
                                                {formatRupiah(
                                                    item.commission_amount,
                                                )}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-xs text-[#6e6e73]">
                                                Seller
                                            </p>
                                            <p className="mt-0.5 text-xs font-semibold text-[#1b7432] tabular-nums">
                                                {formatRupiah(
                                                    item.seller_amount,
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="min-h-11 w-full"
                                    >
                                        <Link href={item.receipt_url}>
                                            <ReceiptText className="size-4" />
                                            Lihat Nota
                                        </Link>
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </>
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

PicketReports.layout = {
    breadcrumbs: [{ title: 'Laporan', href: '/picket/reports' }],
};
