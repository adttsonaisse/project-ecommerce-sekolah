import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Calendar,
    CheckCircle2,
    Info,
    Loader2,
    ReceiptText,
    Search,
    Send,
    Store,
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
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
    ModalHead,
    ModalNotice,
    ModalSummary,
} from '@/components/ui/modal-kit';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import { shortOrderCode } from '@/lib/order-code';
import { safeInternalHref } from '@/lib/url';
import { cn } from '@/lib/utils';

type DailyReportProduct = {
    product_name: string;
    source: string;
    owner_name?: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
    seller_amount?: number;
};

type DailyReportItem = {
    id: number;
    code: string;
    receipt_url: string;
    sold_at: string | null;
    total_quantity: number;
    total_amount: number;
    commission_amount: number;
    seller_amount: number;
    products: DailyReportProduct[];
};

type PreviousReport = {
    id: number;
    report_date: string;
    total_sold: number;
    total_revenue: number;
    submitted_at: string | null;
};

type Props = {
    up_jurusan?: { id: number; name: string } | null;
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
    previous_reports?: PreviousReport[];
};

type ViewMode = 'by_product' | 'all_receipts';

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatDateShort = (value: string) =>
    new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    }).format(new Date(value));

const formatTime = (value: string | null) => {
    if (!value) {
        return '--:--';
    }

    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
};

function formatNumberInput(digits: string): string {
    if (!digits) {
        return '';
    }

    const num = Number(digits);

    return Number.isFinite(num)
        ? new Intl.NumberFormat('id-ID').format(num)
        : '';
}

export default function PicketReports({
    up_jurusan,
    errors,
    daily_report,
    previous_reports = [],
}: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const [viewMode, setViewMode] = useState<ViewMode>('by_product');
    const [q, setQ] = useState('');
    const [cashDigits, setCashDigits] = useState(() =>
        daily_report.total_revenue > 0
            ? String(daily_report.total_revenue)
            : '0',
    );
    const [adminNote, setAdminNote] = useState('');

    const isSubmitted = Boolean(daily_report.submitted_at);

    const totalSellerShare = useMemo(
        () =>
            daily_report.items.reduce(
                (sum, item) => sum + item.seller_amount,
                0,
            ),
        [daily_report.items],
    );

    const productRows = useMemo(() => {
        const grouped = new Map<
            string,
            {
                product_name: string;
                owner_name: string;
                sold: number;
                revenue: number;
                sellerShare: number;
            }
        >();

        for (const item of daily_report.items) {
            const consignmentSubtotal = item.products.reduce(
                (sum, p) => (p.source !== 'Produk UP' ? sum + p.subtotal : sum),
                0,
            );

            for (const product of item.products) {
                const ownerName =
                    product.owner_name ??
                    (product.source === 'Produk UP'
                        ? up_jurusan?.name || 'Produk UP'
                        : 'Titipan Seller');
                const key = `${product.product_name}::${ownerName}`;

                let lineSellerShare = 0;

                if (typeof product.seller_amount === 'number') {
                    lineSellerShare = product.seller_amount;
                } else if (
                    product.source !== 'Produk UP' &&
                    consignmentSubtotal > 0
                ) {
                    lineSellerShare = Math.round(
                        item.seller_amount *
                            (product.subtotal / consignmentSubtotal),
                    );
                }

                const existing = grouped.get(key);

                if (existing) {
                    existing.sold += product.quantity;
                    existing.revenue += product.subtotal;
                    existing.sellerShare += lineSellerShare;
                } else {
                    grouped.set(key, {
                        product_name: product.product_name,
                        owner_name: ownerName,
                        sold: product.quantity,
                        revenue: product.subtotal,
                        sellerShare: lineSellerShare,
                    });
                }
            }
        }

        return Array.from(grouped.values()).sort(
            (a, b) => b.revenue - a.revenue,
        );
    }, [daily_report.items, up_jurusan?.name]);

    const filteredReceipts = useMemo(() => {
        const kw = q.trim().toLowerCase();

        if (!kw) {
            return daily_report.items;
        }

        return daily_report.items.filter(
            (it) =>
                it.code.toLowerCase().includes(kw) ||
                shortOrderCode(it.code).toLowerCase().includes(kw) ||
                it.products.some((p) =>
                    p.product_name.toLowerCase().includes(kw),
                ),
        );
    }, [daily_report.items, q]);

    const countedCash = Number(cashDigits || '0');
    const cashDiff = countedCash - daily_report.total_revenue;
    const cashMatches = cashDiff === 0;

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <Head title="Laporan Piket" />

            <WorkspaceHeader
                title="Laporan Harian"
                description="Periksa penjualan hari ini, hitung kas di laci, lalu kirim laporan ke admin"
                actions={
                    <>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink">
                            <Store className="size-4" aria-hidden="true" />
                            {up_jurusan?.name ?? 'UP Jurusan'}
                        </span>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-semibold text-ink">
                            <Calendar className="size-4" aria-hidden="true" />
                            {formatDateShort(daily_report.date)}
                        </span>
                    </>
                }
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            {errors?.report && (
                <Alert variant="destructive">
                    <AlertTitle>Gagal membuat laporan</AlertTitle>
                    <AlertDescription>{errors.report}</AlertDescription>
                </Alert>
            )}

            {/* 4 KPI Cards */}
            <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
                <div className="flex flex-col gap-1 rounded-[28px] bg-brand p-5 text-white">
                    <span className="text-xs font-semibold text-[#C7D2FE]">
                        Pendapatan
                    </span>
                    <span className="font-heading text-2xl font-extrabold text-white tabular-nums">
                        {formatRupiah(daily_report.total_revenue)}
                    </span>
                </div>

                <div className="flex flex-col gap-1 rounded-[28px] bg-white p-5">
                    <span className="text-xs font-semibold text-subtle">
                        Barang terjual
                    </span>
                    <span className="font-heading text-2xl font-extrabold text-ink tabular-nums">
                        {daily_report.total_sold}
                    </span>
                </div>

                <div className="flex flex-col gap-1 rounded-[28px] bg-white p-5">
                    <span className="text-xs font-semibold text-subtle">
                        Struk
                    </span>
                    <span className="font-heading text-2xl font-extrabold text-ink tabular-nums">
                        {daily_report.items.length}
                    </span>
                </div>

                <div className="flex flex-col gap-1 rounded-[28px] bg-white p-5">
                    <span className="text-xs font-semibold text-subtle">
                        Bagian penjual
                    </span>
                    <span className="font-heading text-2xl font-extrabold text-ink tabular-nums">
                        {formatRupiah(totalSellerShare)}
                    </span>
                </div>
            </section>

            {/* 2-Column Body */}
            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
                {/* Kolom kiri: Penjualan */}
                <section className="flex min-w-0 flex-col gap-3.5 rounded-[32px] bg-white p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-heading text-base font-bold text-ink">
                            {viewMode === 'by_product'
                                ? 'Penjualan per produk'
                                : 'Semua struk hari ini'}
                        </h2>

                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={() => setViewMode('by_product')}
                                className={cn(
                                    'inline-flex h-8 items-center rounded-full px-3 text-xs font-bold transition-colors',
                                    viewMode === 'by_product'
                                        ? 'bg-ink text-white'
                                        : 'bg-canvas text-ink hover:bg-line',
                                )}
                            >
                                Per produk
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('all_receipts')}
                                className={cn(
                                    'inline-flex h-8 items-center rounded-full px-3 text-xs font-bold transition-colors',
                                    viewMode === 'all_receipts'
                                        ? 'bg-ink text-white'
                                        : 'bg-canvas text-ink hover:bg-line',
                                )}
                            >
                                Semua struk
                            </button>
                        </div>
                    </div>

                    {daily_report.items.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-14 text-center">
                            <ReceiptText
                                className="size-6 text-subtle"
                                aria-hidden="true"
                            />
                            <p className="mt-2 text-sm font-bold text-ink">
                                Belum ada data untuk dilaporkan
                            </p>
                            <p className="mt-1 text-xs font-medium text-subtle">
                                Catat penjualan di kasir POS dulu. Setelah ada
                                transaksi, laporan bisa dikirim.
                            </p>
                            <Link
                                href="/picket/pos"
                                className="mt-4 inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-bold text-white"
                            >
                                Buka POS
                            </Link>
                        </div>
                    ) : viewMode === 'by_product' ? (
                        <div className="flex flex-col gap-1.5">
                            <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_56px_96px_104px] items-center gap-3 px-4 py-1 text-[11px] font-bold tracking-wider text-[#94A3B8] uppercase md:grid">
                                <span>PRODUK</span>
                                <span>PEMILIK</span>
                                <span className="text-right">TERJUAL</span>
                                <span className="text-right">OMZET</span>
                                <span className="text-right">
                                    BAGIAN PENJUAL
                                </span>
                            </div>

                            {productRows.map((row, idx) => (
                                <div
                                    key={`${row.product_name}-${row.owner_name}`}
                                    className={cn(
                                        'flex flex-col gap-1.5 rounded-[20px] px-4 py-2.5 text-[13px] md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_56px_96px_104px] md:items-center md:gap-3 md:rounded-full',
                                        idx % 2 === 0
                                            ? 'bg-[#F8FAFC]'
                                            : 'bg-white',
                                    )}
                                >
                                    <span className="truncate font-bold text-ink">
                                        {row.product_name}
                                    </span>
                                    <span className="truncate font-medium text-subtle">
                                        {row.owner_name}
                                    </span>
                                    <span className="font-bold text-ink tabular-nums md:text-right">
                                        {row.sold}
                                    </span>
                                    <span className="font-bold text-ink tabular-nums md:text-right">
                                        {formatRupiah(row.revenue)}
                                    </span>
                                    <span
                                        className={cn(
                                            'font-semibold tabular-nums md:text-right',
                                            row.sellerShare > 0
                                                ? 'text-brand'
                                                : 'text-[#94A3B8]',
                                        )}
                                    >
                                        {row.sellerShare > 0
                                            ? formatRupiah(row.sellerShare)
                                            : '—'}
                                    </span>
                                </div>
                            ))}

                            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line/70 px-4 pt-3 text-[13px] md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_56px_96px_104px] md:items-center md:gap-3">
                                <span className="font-bold text-ink md:col-span-2">
                                    Total · {productRows.length} produk
                                </span>
                                <span className="font-extrabold text-ink tabular-nums md:text-right">
                                    {daily_report.total_sold}
                                </span>
                                <span className="font-extrabold text-ink tabular-nums md:text-right">
                                    {formatRupiah(daily_report.total_revenue)}
                                </span>
                                <span className="font-extrabold text-brand tabular-nums md:text-right">
                                    {formatRupiah(totalSellerShare)}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            <div className="relative w-full sm:w-64">
                                <Search
                                    className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-subtle"
                                    aria-hidden="true"
                                />
                                <input
                                    type="search"
                                    value={q}
                                    onChange={(event) =>
                                        setQ(event.target.value)
                                    }
                                    placeholder="Cari kode struk atau produk..."
                                    aria-label="Cari transaksi laporan"
                                    className="h-9 w-full rounded-full bg-canvas pr-8 pl-8 text-xs font-semibold text-ink placeholder:font-medium placeholder:text-subtle focus:ring-2 focus:ring-brand focus:outline-none"
                                />
                                {q && (
                                    <button
                                        type="button"
                                        onClick={() => setQ('')}
                                        aria-label="Hapus pencarian"
                                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-subtle hover:text-ink"
                                    >
                                        <X className="size-3.5" />
                                    </button>
                                )}
                            </div>

                            {filteredReceipts.length === 0 ? (
                                <p className="rounded-[20px] bg-[#F8FAFC] px-4 py-8 text-center text-xs font-medium text-subtle">
                                    Tidak ada transaksi dengan kata kunci
                                    &ldquo;
                                    {q}&rdquo;.
                                </p>
                            ) : (
                                <div className="flex flex-col gap-2">
                                    {filteredReceipts.map((item) => {
                                        const summary = item.products
                                            .map(
                                                (p) =>
                                                    `${p.product_name} ×${p.quantity}`,
                                            )
                                            .join(', ');

                                        return (
                                            <div
                                                key={item.code}
                                                className="flex flex-wrap items-center gap-3 rounded-[20px] bg-[#F8FAFC] px-4 py-2.5 text-[13px] sm:rounded-full"
                                            >
                                                <span className="w-[72px] shrink-0 font-bold text-ink tabular-nums">
                                                    {shortOrderCode(item.code)}
                                                </span>
                                                <span className="w-12 shrink-0 text-xs font-medium text-subtle tabular-nums">
                                                    {formatTime(item.sold_at)}
                                                </span>
                                                <span className="min-w-0 flex-1 truncate font-medium text-ink">
                                                    {summary}
                                                </span>
                                                <span className="shrink-0 font-extrabold text-ink tabular-nums">
                                                    {formatRupiah(
                                                        item.total_amount,
                                                    )}
                                                </span>
                                                {item.receipt_url &&
                                                    item.receipt_url !==
                                                        '#' && (
                                                        <Link
                                                            href={safeInternalHref(
                                                                item.receipt_url,
                                                                '/picket/reports',
                                                            )}
                                                            className="inline-flex h-7 shrink-0 items-center rounded-full bg-white px-3 text-xs font-bold text-ink ring-1 ring-line transition hover:bg-canvas"
                                                        >
                                                            Detail
                                                        </Link>
                                                    )}
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </section>

                {/* Kolom kanan: Hitung Kas & Kirim Laporan */}
                <aside className="flex flex-col gap-4 rounded-[32px] bg-white p-6 xl:sticky xl:top-5">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-heading text-base font-bold text-ink">
                            Hitung kas
                        </h2>
                        <span
                            className={cn(
                                'inline-flex items-center rounded-full px-3 py-1 text-xs font-bold',
                                isSubmitted
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : 'bg-[#FEF3C7] text-[#92400E]',
                            )}
                        >
                            {isSubmitted ? 'Sudah dikirim' : 'Belum dikirim'}
                        </span>
                    </div>

                    <div className="flex flex-col gap-1 rounded-[24px] bg-canvas p-4">
                        <span className="text-xs font-semibold text-subtle">
                            Estimasi di laci
                        </span>
                        <span className="font-heading text-2xl font-extrabold text-ink tabular-nums">
                            {formatRupiah(daily_report.total_revenue)}
                        </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="cash-counted"
                            className="text-[13px] font-bold text-ink"
                        >
                            Kas dihitung
                        </label>
                        <div className="flex h-12 items-center gap-2 rounded-full bg-[#F8FAFC] px-4 ring-1 ring-line ring-inset focus-within:ring-2 focus-within:ring-brand">
                            <span className="text-sm font-bold text-subtle">
                                Rp
                            </span>
                            <input
                                id="cash-counted"
                                type="text"
                                inputMode="numeric"
                                disabled={isSubmitted}
                                value={formatNumberInput(cashDigits)}
                                onChange={(event) => {
                                    const cleaned = event.target.value.replace(
                                        /\D/g,
                                        '',
                                    );
                                    setCashDigits(cleaned);
                                }}
                                className="w-full min-w-0 bg-transparent text-[15px] font-extrabold text-ink tabular-nums focus:outline-none disabled:opacity-60"
                            />
                        </div>
                    </div>

                    <div
                        className={cn(
                            'flex items-center gap-2 rounded-[16px] px-3.5 py-2.5 text-xs font-semibold',
                            cashMatches
                                ? 'bg-[#DCFCE7] text-[#15803D]'
                                : 'bg-[#FEF3C7] text-[#92400E]',
                        )}
                    >
                        {cashMatches ? (
                            <>
                                <CheckCircle2
                                    className="size-3.5 shrink-0"
                                    aria-hidden="true"
                                />
                                <span>
                                    Kas sesuai dengan penjualan tercatat
                                </span>
                            </>
                        ) : (
                            <>
                                <AlertTriangle
                                    className="size-3.5 shrink-0 text-[#B45309]"
                                    aria-hidden="true"
                                />
                                <span>
                                    Selisih {cashDiff > 0 ? 'lebih' : 'kurang'}{' '}
                                    {formatRupiah(Math.abs(cashDiff))} dari
                                    penjualan tercatat
                                </span>
                            </>
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="report-admin-note"
                            className="text-[13px] font-bold text-ink"
                        >
                            Catatan untuk admin
                        </label>
                        <textarea
                            id="report-admin-note"
                            rows={3}
                            disabled={isSubmitted}
                            value={adminNote}
                            onChange={(event) =>
                                setAdminNote(event.target.value)
                            }
                            placeholder="Contoh: selisih barang titipan atau uang kembalian..."
                            className="w-full resize-none rounded-[20px] bg-[#F8FAFC] p-3.5 text-[13px] font-medium text-ink placeholder:text-[#94A3B8] focus:ring-2 focus:ring-brand focus:outline-none disabled:opacity-60"
                        />
                    </div>

                    {previous_reports.length > 0 && (
                        <div className="flex flex-col gap-2 pt-2">
                            <p className="text-xs font-bold text-[#94A3B8]">
                                Laporan sebelumnya
                            </p>
                            {previous_reports.map((prev) => (
                                <div
                                    key={prev.id}
                                    className="flex items-center justify-between gap-2 text-xs"
                                >
                                    <span className="inline-flex items-center gap-1.5 font-medium text-subtle">
                                        <CheckCircle2
                                            className="size-3.5 text-[#16A34A]"
                                            aria-hidden="true"
                                        />
                                        {formatDateShort(prev.report_date)}
                                    </span>
                                    <span className="font-bold text-ink tabular-nums">
                                        {formatRupiah(prev.total_revenue)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    {isSubmitted ? (
                        <div className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#DCFCE7] px-5 text-sm font-bold text-[#15803D]">
                            <CheckCircle2
                                className="size-4"
                                aria-hidden="true"
                            />
                            Laporan terkirim
                        </div>
                    ) : daily_report.items.length === 0 ? (
                        <button
                            type="button"
                            disabled
                            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white opacity-45"
                        >
                            <Send className="size-4" aria-hidden="true" />
                            Belum ada transaksi
                        </button>
                    ) : (
                        <AlertDialog>
                            <AlertDialogTrigger asChild>
                                <button
                                    type="button"
                                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white transition hover:bg-ink/90"
                                >
                                    <Send
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Kirim laporan ke admin
                                </button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                                <ModalHead icon={Send}>
                                    <AlertDialogTitle>
                                        Kirim laporan hari ini?
                                    </AlertDialogTitle>
                                    <AlertDialogDescription>
                                        {daily_report.date} · ke admin jurusan
                                    </AlertDialogDescription>
                                </ModalHead>
                                <ModalSummary
                                    rows={[
                                        {
                                            label: 'Omzet',
                                            value: formatRupiah(
                                                daily_report.total_revenue,
                                            ),
                                        },
                                        {
                                            label: 'Barang terjual · transaksi',
                                            value: `${daily_report.total_sold} · ${daily_report.items.length}`,
                                        },
                                        {
                                            label: 'Uang tunai seharusnya',
                                            value: formatRupiah(
                                                daily_report.total_revenue,
                                            ),
                                        },
                                        {
                                            label: 'Uang dihitung',
                                            value: formatRupiah(countedCash),
                                            strong: true,
                                            valueClassName: cashMatches
                                                ? 'text-[#166534]'
                                                : 'text-[#B91C1C]',
                                        },
                                    ]}
                                />
                                {adminNote.trim() !== '' && (
                                    <p className="text-xs leading-5 font-medium text-subtle">
                                        Catatan: “{adminNote.trim()}”
                                    </p>
                                )}
                                <ModalNotice tone="info" icon={Info}>
                                    Laporan tidak bisa diubah setelah dikirim,
                                    dan kasir POS berhenti mencatat penjualan
                                    hari ini.
                                </ModalNotice>
                                <Form
                                    action="/picket/up-jurusan/report"
                                    method="post"
                                    disableWhileProcessing
                                    className="contents"
                                >
                                    {({ processing }) => (
                                        <AlertDialogFooter>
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
                                                variant="secondary"
                                                disabled={processing}
                                            >
                                                {processing ? (
                                                    <Loader2 className="size-4 animate-spin" />
                                                ) : (
                                                    <Send className="size-4" />
                                                )}
                                                {processing
                                                    ? 'Mengirim...'
                                                    : 'Kirim laporan'}
                                            </Button>
                                        </AlertDialogFooter>
                                    )}
                                </Form>
                            </AlertDialogContent>
                        </AlertDialog>
                    )}
                </aside>
            </div>
        </WorkspacePage>
    );
}

PicketReports.layout = {
    breadcrumbs: [{ title: 'Laporan', href: '/picket/reports' }],
};
