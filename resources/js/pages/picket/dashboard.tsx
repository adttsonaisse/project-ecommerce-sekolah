import { Head, Link, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    Clock,
    PackageOpen,
    Receipt,
    ShoppingBasket,
    Store,
    Wallet,
} from 'lucide-react';
import { EndShiftDialog } from '@/components/picket/end-shift-dialog';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import { shortOrderCode } from '@/lib/order-code';
import { safeInternalHref } from '@/lib/url';
import { cn } from '@/lib/utils';

type PosProduct = {
    id: number;
    product_name: string;
    available_quantity: number;
};

type StockAttentionItem = {
    key: string;
    product_name: string;
    available_quantity: number;
    reference_quantity: number;
};

type DailyReportTransaction = {
    id: number;
    code: string;
    receipt_url: string;
    sold_at?: string | null;
    total_quantity: number;
    total_amount: number;
    commission_amount: number;
    seller_amount: number;
    products?: {
        product_name: string;
        quantity: number;
    }[];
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
    order_items: { status: { code: string } }[];
    pos_products: PosProduct[];
    consignments: Consignment[];
    stock_attention?: StockAttentionItem[];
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

const formatTime = (value?: string | null) => {
    if (!value) {
        return '--:--';
    }

    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
};

function getGreeting(): string {
    const hour = new Date().getHours();

    if (hour < 11) {
        return 'Selamat pagi';
    }

    if (hour < 15) {
        return 'Selamat siang';
    }

    if (hour < 19) {
        return 'Selamat sore';
    }

    return 'Selamat malam';
}

export default function PicketDashboard({
    up_jurusan,
    pos_products,
    consignments,
    stock_attention,
    daily_report,
    order_items,
}: Props) {
    const { auth, flash } = usePage().props;
    const isSubmitted = daily_report.status.code === 'submitted';

    const firstName = auth.user?.name?.trim().split(/\s+/)[0] || 'Petugas';
    const todayFormatted = new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    }).format(new Date());

    const awaitingReceive = consignments.filter(
        (consignment) =>
            ['approved', 'received'].includes(consignment.status.code) &&
            consignment.received_quantity < consignment.requested_quantity,
    );

    const stockAttentionItems: StockAttentionItem[] =
        stock_attention ??
        pos_products
            .filter((product) => product.available_quantity <= 5)
            .slice(0, 6)
            .map((product) => ({
                key: String(product.id),
                product_name: product.product_name,
                available_quantity: product.available_quantity,
                reference_quantity: Math.max(10, product.available_quantity),
            }));

    const sellerShareTotal = daily_report.items.reduce(
        (total, item) => total + item.seller_amount,
        0,
    );
    const upIncomeTotal = daily_report.items.reduce(
        (total, item) => total + item.commission_amount,
        0,
    );
    const settlementTotal = daily_report.total_revenue;
    const sellerBarPct =
        settlementTotal > 0
            ? Math.min(
                  100,
                  Math.max(
                      0,
                      Math.round((sellerShareTotal / settlementTotal) * 100),
                  ),
              )
            : 0;
    const upBarPct = settlementTotal > 0 ? Math.max(0, 100 - sellerBarPct) : 0;

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <Head title="Dashboard Piket" />

            <WorkspaceHeader
                title={`${getGreeting()}, ${firstName}`}
                description={`Tugas piket · ${up_jurusan?.name ?? 'UP Jurusan'} · ${todayFormatted}`}
                actions={
                    <>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink">
                            <Store className="size-4" aria-hidden="true" />
                            {up_jurusan?.name ?? 'UP Jurusan'}
                        </span>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-semibold text-ink">
                            <span
                                className={cn(
                                    'size-2 rounded-full',
                                    isSubmitted
                                        ? 'bg-[#94A3B8]'
                                        : 'bg-[#16A34A]',
                                )}
                                aria-hidden="true"
                            />
                            {isSubmitted ? 'Laporan terkirim' : 'Shift buka'}
                        </span>
                        <EndShiftDialog
                            orders={order_items}
                            reportOpen={!isSubmitted}
                        />
                    </>
                }
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            {/* Banner status laporan harian */}
            {isSubmitted && daily_report.submitted_at ? (
                <div
                    role="status"
                    className="flex flex-wrap items-center gap-3 rounded-[24px] bg-[#DCFCE7] py-2.5 pr-2.5 pl-5 text-sm font-semibold text-[#15803D] sm:rounded-full"
                >
                    <CheckCircle2
                        className="size-[18px] shrink-0"
                        aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                        Laporan harian sudah dikirim pukul{' '}
                        {formatTime(daily_report.submitted_at)}. Transaksi POS
                        baru hari ini sudah ditutup.
                    </span>
                    <Link
                        href="/picket/reports"
                        className="inline-flex h-8 shrink-0 items-center rounded-full bg-[#15803D] px-3.5 text-xs font-bold text-white transition hover:opacity-90"
                    >
                        Lihat laporan
                    </Link>
                </div>
            ) : (
                <div
                    role="status"
                    className="flex flex-wrap items-center gap-3 rounded-[24px] bg-[#FEF3C7] py-2.5 pr-2.5 pl-5 text-[13px] font-semibold text-[#92400E] sm:rounded-full"
                >
                    <Clock
                        className="size-[18px] shrink-0 text-[#B45309]"
                        aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                        Laporan hari ini belum dikirim. Kirim sebelum shift
                        piket berakhir.
                    </span>
                    <Link
                        href="/picket/reports"
                        className="inline-flex h-8 shrink-0 items-center rounded-full bg-[#92400E] px-3.5 text-xs font-bold text-white transition hover:opacity-90"
                    >
                        Buka laporan
                    </Link>
                </div>
            )}

            {/* 4 KPI Pill Cards */}
            <section
                aria-label="Ringkasan aktivitas hari ini"
                className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
            >
                <Link
                    href="/picket/reports"
                    className="flex items-center gap-3.5 rounded-full bg-brand px-4 py-3.5 text-white transition hover:opacity-95"
                >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/15">
                        <Receipt
                            className="size-[18px] text-white"
                            aria-hidden="true"
                        />
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#C7D2FE]">
                            Transaksi hari ini
                        </p>
                        <p className="font-heading text-xl leading-tight font-extrabold text-white tabular-nums">
                            {daily_report.items.length}
                        </p>
                    </div>
                </Link>

                <div className="flex items-center gap-3.5 rounded-full bg-white px-4 py-3.5">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas">
                        <ShoppingBasket
                            className="size-[18px] text-ink"
                            aria-hidden="true"
                        />
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-subtle">
                            Barang terjual
                        </p>
                        <p className="font-heading text-xl leading-tight font-extrabold text-ink tabular-nums">
                            {daily_report.total_sold}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3.5 rounded-full bg-white px-4 py-3.5">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas">
                        <Wallet
                            className="size-[18px] text-ink"
                            aria-hidden="true"
                        />
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-subtle">
                            Pendapatan POS
                        </p>
                        <p className="truncate font-heading text-xl leading-tight font-extrabold text-ink tabular-nums">
                            {formatRupiah(daily_report.total_revenue)}
                        </p>
                    </div>
                </div>

                <Link
                    href="/picket/receiving"
                    className="flex items-center gap-3.5 rounded-full bg-white px-4 py-3.5 transition hover:bg-white/80"
                >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-canvas">
                        <PackageOpen
                            className="size-[18px] text-ink"
                            aria-hidden="true"
                        />
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-subtle">
                            Menunggu diterima
                        </p>
                        <p className="font-heading text-xl leading-tight font-extrabold text-ink tabular-nums">
                            {awaitingReceive.length} item
                        </p>
                    </div>
                </Link>
            </section>

            {/* Baris tengah: Setoran kas hari ini + Menunggu diterima */}
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
                <div className="flex flex-col justify-between gap-5 rounded-[32px] bg-white p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-heading text-base font-bold text-ink">
                            Setoran kas hari ini
                        </h2>
                        <span className="text-xs font-bold text-brand">
                            Pembagian kas dari transaksi tercatat
                        </span>
                    </div>

                    <p className="font-heading text-3xl leading-none font-extrabold tracking-[-0.02em] text-ink tabular-nums sm:text-4xl">
                        {formatRupiah(settlementTotal)}
                    </p>

                    <div className="flex h-3.5 w-full gap-0.5 overflow-hidden rounded-full bg-canvas">
                        {settlementTotal > 0 && sellerBarPct > 0 && (
                            <div
                                className="h-full bg-brand transition-all duration-300"
                                style={{ width: `${sellerBarPct}%` }}
                            />
                        )}
                        {settlementTotal > 0 && upBarPct > 0 && (
                            <div
                                className="h-full bg-[#A5B4FC] transition-all duration-300"
                                style={{ width: `${upBarPct}%` }}
                            />
                        )}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div className="flex flex-col gap-1">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-subtle">
                                <span
                                    className="size-2 rounded-full bg-brand"
                                    aria-hidden="true"
                                />
                                Bagian penjual (titipan)
                            </span>
                            <span className="text-sm font-extrabold text-ink tabular-nums">
                                {formatRupiah(sellerShareTotal)}
                            </span>
                        </div>
                        <div className="flex flex-col gap-1">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-subtle">
                                <span
                                    className="size-2 rounded-full bg-[#A5B4FC]"
                                    aria-hidden="true"
                                />
                                Pendapatan UP
                            </span>
                            <span className="text-sm font-extrabold text-ink tabular-nums">
                                {formatRupiah(upIncomeTotal)}
                            </span>
                        </div>
                        <div className="flex flex-col gap-1">
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-subtle">
                                <span
                                    className="size-2 rounded-full bg-[#CBD5E1]"
                                    aria-hidden="true"
                                />
                                Struk
                            </span>
                            <span className="text-sm font-extrabold text-ink tabular-nums">
                                {daily_report.items.length}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-3.5 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-heading text-base font-bold text-ink">
                            Menunggu diterima
                        </h2>
                        <Link
                            href="/picket/receiving"
                            className="text-xs font-bold text-brand hover:underline"
                        >
                            Terima barang
                        </Link>
                    </div>

                    {awaitingReceive.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-6 text-center">
                            <p className="text-sm font-bold text-ink">
                                Semua barang sudah diterima
                            </p>
                            <p className="mt-1 text-xs font-medium text-subtle">
                                Tidak ada titipan yang menunggu penerimaan
                                fisik.
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2.5">
                            {awaitingReceive.slice(0, 3).map((item) => {
                                const remaining =
                                    item.requested_quantity -
                                    item.received_quantity;

                                return (
                                    <div
                                        key={item.id}
                                        className="flex items-center justify-between gap-3 rounded-full bg-[#F8FAFC] py-2 pr-2 pl-4"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-[13px] font-bold text-ink">
                                                {item.product_name}
                                            </p>
                                            <p className="truncate text-xs font-medium text-subtle">
                                                {item.seller_name} · {remaining}{' '}
                                                pcs
                                            </p>
                                        </div>
                                        <Link
                                            href={`/picket/receiving?consignment=${item.id}`}
                                            className="inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-ink px-3.5 text-xs font-bold text-white transition hover:bg-ink/90"
                                        >
                                            Terima
                                        </Link>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>

            {/* Baris bawah: Struk terbaru + Perhatian stok */}
            <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
                <div className="flex flex-col gap-3 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-heading text-base font-bold text-ink">
                            Struk terbaru
                        </h2>
                        <Link
                            href="/picket/reports"
                            className="text-xs font-bold text-brand hover:underline"
                        >
                            Lihat semua
                        </Link>
                    </div>

                    {daily_report.items.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-10 text-center">
                            <Receipt
                                className="size-6 text-subtle"
                                aria-hidden="true"
                            />
                            <p className="mt-2 text-sm font-bold text-ink">
                                Belum ada transaksi hari ini
                            </p>
                            <p className="mt-1 text-xs font-medium text-subtle">
                                Nota POS yang tercatat hari ini akan muncul di
                                sini.
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {daily_report.items.slice(0, 8).map((item) => {
                                const summaryText =
                                    item.products && item.products.length > 0
                                        ? item.products
                                              .map(
                                                  (p) =>
                                                      `${p.product_name} ×${p.quantity}`,
                                              )
                                              .join(', ')
                                        : `${item.total_quantity} item`;

                                const rowClass =
                                    'flex items-center gap-3 rounded-full bg-[#F8FAFC] px-4 py-2.5 text-[13px] transition-colors hover:bg-canvas';

                                const rowInner = (
                                    <>
                                        <span className="w-[72px] shrink-0 font-bold text-ink tabular-nums">
                                            {shortOrderCode(item.code)}
                                        </span>
                                        <span className="w-12 shrink-0 font-medium text-subtle tabular-nums">
                                            {formatTime(item.sold_at)}
                                        </span>
                                        <span className="min-w-0 flex-1 truncate font-medium text-ink">
                                            {summaryText}
                                        </span>
                                        <span className="shrink-0 font-extrabold text-ink tabular-nums">
                                            {formatRupiah(item.total_amount)}
                                        </span>
                                    </>
                                );

                                return item.receipt_url &&
                                    item.receipt_url !== '#' ? (
                                    <Link
                                        key={`${item.code}-${item.id}`}
                                        href={safeInternalHref(
                                            item.receipt_url,
                                            '/picket/reports',
                                        )}
                                        className={rowClass}
                                    >
                                        {rowInner}
                                    </Link>
                                ) : (
                                    <div
                                        key={`${item.code}-${item.id}`}
                                        className={rowClass}
                                    >
                                        {rowInner}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="flex flex-col gap-4 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="font-heading text-base font-bold text-ink">
                            Perhatian stok
                        </h2>
                        <Link
                            href="/picket/pos"
                            className="text-xs font-bold text-brand hover:underline"
                        >
                            Buka POS
                        </Link>
                    </div>

                    {stockAttentionItems.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-10 text-center">
                            <p className="text-sm font-bold text-ink">
                                Semua stok aman
                            </p>
                            <p className="mt-1 text-xs font-medium text-subtle">
                                Tidak ada produk dengan stok menipis (≤ 5 pcs).
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3.5">
                            {stockAttentionItems.map((product) => {
                                const isSoldOut =
                                    product.available_quantity <= 0;
                                const isLow =
                                    product.available_quantity > 0 &&
                                    product.available_quantity <= 5;
                                const pct = isSoldOut
                                    ? 0
                                    : Math.min(
                                          100,
                                          Math.max(
                                              10,
                                              Math.round(
                                                  (product.available_quantity /
                                                      Math.max(
                                                          10,
                                                          product.reference_quantity,
                                                      )) *
                                                      100,
                                              ),
                                          ),
                                      );

                                return (
                                    <div
                                        key={product.key}
                                        className="flex flex-col gap-1.5"
                                    >
                                        <div className="flex items-center justify-between gap-3 text-[13px]">
                                            <span className="min-w-0 truncate font-bold text-ink">
                                                {product.product_name}
                                            </span>
                                            <span
                                                className={cn(
                                                    'shrink-0 text-xs font-bold tabular-nums',
                                                    isSoldOut
                                                        ? 'text-danger'
                                                        : isLow
                                                          ? 'text-[#D97706]'
                                                          : 'text-subtle',
                                                )}
                                            >
                                                {isSoldOut
                                                    ? 'Habis'
                                                    : `${product.available_quantity} tersisa`}
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full overflow-hidden rounded-[3px] bg-canvas">
                                            {pct > 0 && (
                                                <div
                                                    className={cn(
                                                        'h-full rounded-[3px] transition-all duration-300',
                                                        isLow
                                                            ? 'bg-[#F59E0B]'
                                                            : 'bg-brand',
                                                    )}
                                                    style={{
                                                        width: `${pct}%`,
                                                    }}
                                                />
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </section>
        </WorkspacePage>
    );
}

PicketDashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: '/picket/dashboard' }],
};
