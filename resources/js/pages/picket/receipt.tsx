import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Copy, Printer } from 'lucide-react';
import { useState } from 'react';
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
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';

type ReceiptItem = {
    id: number;
    product_name: string;
    source: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
};

type Props = {
    /** Shown to the buyer the sale was attached to. */
    for_buyer?: boolean;
    sale: {
        buyer_name?: string | null;
        id: number;
        code: string;
        sold_at: string | null;
        total_quantity: number;
        total_amount: number;
        up_jurusan: { id: number; name: string };
        picket: { id: number; name: string };
        items: ReceiptItem[];
    };
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatDateTime = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              dateStyle: 'full',
              timeStyle: 'short',
          }).format(new Date(value))
        : '-';

export default function PicketReceipt({ sale, for_buyer = false }: Props) {
    const [copied, setCopied] = useState(false);

    const copyCode = async () => {
        try {
            await navigator.clipboard.writeText(sale.code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // ignore clipboard errors
        }
    };

    return (
        <WorkspacePage
            maxWidth="3xl"
            className="print:min-h-0 print:max-w-none print:bg-canvas print:p-0"
        >
            <Head title={`Nota ${sale.code}`} />

            <div className="print:hidden">
                <WorkspaceHeader
                    backHref={for_buyer ? '/notifications' : '/picket/pos'}
                    backLabel={
                        for_buyer ? 'Kembali ke notifikasi' : 'Kembali ke POS'
                    }
                    title={
                        <span className="inline-flex flex-wrap items-center gap-2 font-mono">
                            <span>{sale.code}</span>
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                onClick={copyCode}
                                aria-label="Salin kode nota"
                                className="size-9 rounded-md"
                            >
                                <Copy className="size-4" />
                            </Button>
                            {copied && (
                                <span className="font-sans text-xs font-medium text-[#15803D]">
                                    Tersalin
                                </span>
                            )}
                        </span>
                    }
                    description={`${formatDateTime(sale.sold_at)} (${sale.total_quantity} item)`}
                    badge={
                        <WorkspaceStatusBadge tone="info" label="Nota POS" />
                    }
                    actions={
                        <Button
                            type="button"
                            onClick={() => window.print()}
                            className="min-h-11 sm:min-h-9"
                        >
                            <Printer className="size-4" />
                            Cetak Nota
                        </Button>
                    }
                />
            </div>

            <WorkspaceSection className="print:border-0 print:bg-canvas print:shadow-none">
                <header className="border-b border-line/60 pb-6">
                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div>
                            <p className="text-xs font-semibold tracking-wider text-subtle uppercase">
                                SmeCart POS
                            </p>
                            <h2 className="mt-1 text-xl font-extrabold text-ink">
                                {sale.up_jurusan.name}
                            </h2>
                            <p className="mt-1 text-sm text-subtle">
                                Transaksi tunai oleh {sale.picket.name}
                                {sale.buyer_name &&
                                    ` · Pembeli ${sale.buyer_name}`}
                            </p>
                        </div>
                        <div className="rounded-[16px] bg-canvas px-4 py-3 text-left sm:text-right">
                            <p className="font-mono text-sm font-semibold text-ink">
                                {sale.code}
                            </p>
                            <p className="mt-1 text-xs text-subtle">
                                {formatDateTime(sale.sold_at)}
                            </p>
                        </div>
                    </div>

                    <div className="mt-5 grid gap-4 rounded-[16px] bg-canvas p-4 text-sm sm:grid-cols-3">
                        <div>
                            <span className="text-xs font-medium tracking-wide text-subtle uppercase">
                                Petugas Piket
                            </span>
                            <p className="mt-1 font-semibold text-ink">
                                {sale.picket.name}
                            </p>
                        </div>
                        <div>
                            <span className="text-xs font-medium tracking-wide text-subtle uppercase">
                                Metode Bayar
                            </span>
                            <p className="mt-1 font-semibold text-ink">Tunai</p>
                        </div>
                        <div className="sm:text-right">
                            <span className="text-xs font-medium tracking-wide text-subtle uppercase">
                                Total Item
                            </span>
                            <p className="mt-1 font-semibold text-ink">
                                {sale.total_quantity} item
                            </p>
                        </div>
                    </div>
                </header>

                <div className="mt-6 hidden overflow-hidden rounded-[16px] bg-canvas md:block print:block print:border print:border-line">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="px-4">Produk</TableHead>
                                <TableHead className="px-4 text-right">
                                    Qty
                                </TableHead>
                                <TableHead className="px-4 text-right">
                                    Harga
                                </TableHead>
                                <TableHead className="px-4 text-right">
                                    Subtotal
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {sale.items.map((item) => (
                                <TableRow key={item.id}>
                                    <TableCell className="px-4 whitespace-normal">
                                        <p className="font-semibold text-ink">
                                            {item.product_name}
                                        </p>
                                        <Badge
                                            variant="outline"
                                            className="mt-1 text-xs"
                                        >
                                            {item.source}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="px-4 text-right text-sm text-ink tabular-nums">
                                        {item.quantity}
                                    </TableCell>
                                    <TableCell className="px-4 text-right text-sm text-subtle tabular-nums">
                                        {formatRupiah(item.unit_price)}
                                    </TableCell>
                                    <TableCell className="px-4 text-right font-semibold text-ink tabular-nums">
                                        {formatRupiah(item.subtotal)}
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>

                <div className="mt-6 divide-y divide-line/60 rounded-[16px] bg-canvas md:hidden print:hidden">
                    {sale.items.map((item) => (
                        <div key={item.id} className="space-y-1.5 p-3.5">
                            <div className="flex items-start justify-between gap-2">
                                <p className="font-semibold text-ink">
                                    {item.product_name}
                                </p>
                                <Badge
                                    variant="outline"
                                    className="shrink-0 text-xs"
                                >
                                    {item.source}
                                </Badge>
                            </div>
                            <div className="flex items-center justify-between text-xs text-subtle tabular-nums">
                                <span>
                                    {item.quantity} x{' '}
                                    {formatRupiah(item.unit_price)}
                                </span>
                                <span className="text-sm font-semibold text-ink">
                                    {formatRupiah(item.subtotal)}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>

                <footer className="mt-6 rounded-[16px] bg-ink p-5 text-white print:border print:border-line print:bg-canvas print:text-ink">
                    <div className="flex items-center justify-between gap-4">
                        <span className="text-sm font-medium tracking-wide text-white/70 uppercase print:text-subtle">
                            Total Bayar
                        </span>
                        <span className="text-xl font-semibold tabular-nums">
                            {formatRupiah(sale.total_amount)}
                        </span>
                    </div>
                    <p className="mt-1 text-xs text-white/70 print:text-subtle">
                        {sale.total_quantity} item / Tunai
                    </p>
                </footer>

                <p className="mt-5 text-center text-xs leading-5 text-subtle">
                    Simpan nota ini sebagai bukti transaksi POS UP Jurusan.
                </p>

                {!for_buyer && (
                    <div className="mt-4 flex flex-wrap justify-center gap-2 print:hidden">
                        <Button
                            asChild
                            variant="outline"
                            className="min-h-11 sm:min-h-9"
                        >
                            <Link href="/picket/reports">Lihat Laporan</Link>
                        </Button>
                        <Button asChild className="min-h-11 sm:min-h-9">
                            <Link href="/picket/pos">
                                <ArrowLeft className="size-4" />
                                Transaksi Baru
                            </Link>
                        </Button>
                    </div>
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

PicketReceipt.layout = {
    breadcrumbs: [{ title: 'Receipt', href: '#' }],
};
