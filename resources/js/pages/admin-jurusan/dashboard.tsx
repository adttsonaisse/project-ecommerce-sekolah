import { Head, Link, usePage } from '@inertiajs/react';
import {
    BellRing,
    Handshake,
    Inbox,
    Receipt,
    Store,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { RemindReportDialog } from '@/components/admin-jurusan/remind-report-dialog';
import { WorkspaceHeader, WorkspacePage } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';

type WeeklyPoint = {
    day: string;
    date: string;
    revenue: number;
    is_today: boolean;
    is_future: boolean;
};

type LowStockItem = {
    id: number;
    name: string;
    stock: number;
    max_stock: number;
    level: 'critical' | 'low' | 'ok';
};

type Dashboard = {
    up_jurusan?: {
        id: number;
        name: string;
        description: string | null;
    } | null;
    today_sales: number;
    today_transactions?: number;
    month_revenue?: number;
    pending_requests: number;
    awaiting_receive: number;
    report_status: {
        code: 'no_picket' | 'not_submitted' | 'submitted';
        label: string;
        picket_name: string | null;
        submitted_at: string | null;
    };
    weekly_revenue?: WeeklyPoint[];
    picket_officer?: {
        id: number;
        name: string;
        email: string;
        phone: string | null;
        class_name: string | null;
        today_cash: number;
        submitted_at: string | null;
    } | null;
    low_stock_products?: LowStockItem[];
    recent_requests: {
        id: number;
        seller_name: string;
        product_name: string;
        up_jurusan_name: string;
        requested_quantity: number;
        unit_price?: number;
        href: string;
        status: { code: string; label: string };
    }[];
};

type Props = { dashboard: Dashboard };

function formatCompactRupiah(value: number): string {
    if (value >= 1_000_000) {
        const jt = (value / 1_000_000).toFixed(1).replace('.', ',');

        return `Rp ${jt} jt`;
    }

    if (value >= 1_000) {
        return `Rp ${Math.round(value / 1_000)}rb`;
    }

    return formatRupiah(value);
}

function formatTime(value: string): string {
    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
}

function greetingLabel(): string {
    const hour = new Date().getHours();

    if (hour < 11) {
        return 'Selamat pagi';
    }

    if (hour < 15) {
        return 'Selamat siang';
    }

    if (hour < 18) {
        return 'Selamat sore';
    }

    return 'Selamat malam';
}

function initialsOf(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
        return 'PO';
    }

    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }

    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function AdminJurusanDashboard({ dashboard }: Props) {
    const { auth } = usePage().props;
    const userName = auth.user?.name ?? 'Admin Jurusan';
    const up = dashboard.up_jurusan ?? null;
    const todayDate = new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    }).format(new Date());

    const subtitleParts = [
        up?.name ?? 'Belum ada UP Jurusan',
        up?.description,
        todayDate,
    ].filter(Boolean);

    const weekly = dashboard.weekly_revenue ?? [];
    const maxWeekly = Math.max(1, ...weekly.map((point) => point.revenue));
    const picket = dashboard.picket_officer ?? null;
    const lowStock = dashboard.low_stock_products ?? [];

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <Head title="Dashboard Admin Jurusan" />

            <WorkspaceHeader
                title={`${greetingLabel()}, ${userName}`}
                description={subtitleParts.join(' · ')}
                actions={
                    <Link
                        href="/admin-jurusan/up-jurusan"
                        className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-bold text-ink transition-colors hover:bg-white/80"
                    >
                        <span
                            className={cn(
                                'size-2 rounded-full',
                                up ? 'bg-[#16A34A]' : 'bg-[#F59E0B]',
                            )}
                            aria-hidden="true"
                        />
                        <span>
                            {up ? `${up.name} · Buka` : 'Buat UP Jurusan'}
                        </span>
                    </Link>
                }
            />

            {dashboard.pending_requests > 0 && (
                <div
                    role="status"
                    className="flex flex-col gap-3 rounded-[28px] bg-[#FEF3C7] px-5 py-3 sm:flex-row sm:items-center sm:rounded-full sm:py-2.5 sm:pr-2.5"
                >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                        <Inbox
                            className="size-[18px] shrink-0 text-[#92400E]"
                            aria-hidden="true"
                        />
                        <p className="text-[13px] font-semibold text-[#92400E]">
                            {dashboard.pending_requests} seller mengajukan titip
                            barang di {up?.name ?? 'UP Jurusan'} — setujui agar
                            petugas piket dapat memverifikasi barangnya.
                        </p>
                    </div>
                    <Link
                        href="/admin-jurusan/consignments"
                        className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#92400E] px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
                    >
                        Tinjau sekarang
                    </Link>
                </div>
            )}

            {/* 4 Pill KPI Row (matches Dept Dashboard in SmeCart.pen) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Link
                    href="/admin-jurusan/reports"
                    className="flex items-center gap-3 rounded-full bg-brand py-3.5 pr-[18px] pl-3.5 text-white transition-opacity hover:opacity-95"
                >
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15">
                        <Wallet className="size-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-[#C7D2FE]">
                            Omzet hari ini
                        </span>
                        <span className="block truncate text-xl font-extrabold tabular-nums">
                            {formatRupiah(dashboard.today_sales)}
                        </span>
                    </span>
                </Link>

                <Link
                    href="/admin-jurusan/reports"
                    className="flex items-center gap-3 rounded-full bg-white py-3.5 pr-[18px] pl-3.5 text-ink transition-colors hover:bg-white/80"
                >
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                        <Receipt className="size-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-subtle">
                            Transaksi hari ini
                        </span>
                        <span className="block truncate text-xl font-extrabold tabular-nums">
                            {dashboard.today_transactions ?? 0}
                        </span>
                    </span>
                </Link>

                <Link
                    href="/admin-jurusan/reports"
                    className="flex items-center gap-3 rounded-full bg-white py-3.5 pr-[18px] pl-3.5 text-ink transition-colors hover:bg-white/80"
                >
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                        <TrendingUp
                            className="size-[18px]"
                            aria-hidden="true"
                        />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-subtle">
                            Omzet bulan ini
                        </span>
                        <span className="block truncate text-xl font-extrabold tabular-nums">
                            {formatCompactRupiah(dashboard.month_revenue ?? 0)}
                        </span>
                    </span>
                </Link>

                <Link
                    href="/admin-jurusan/consignments"
                    className="flex items-center gap-3 rounded-full bg-white py-3.5 pr-[18px] pl-3.5 text-ink transition-colors hover:bg-white/80"
                >
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                        <Inbox className="size-[18px]" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-subtle">
                            Permintaan titipan
                        </span>
                        <span className="block truncate text-xl font-extrabold tabular-nums">
                            {dashboard.pending_requests}
                        </span>
                    </span>
                </Link>
            </div>

            {/* Row Top: Revenue this week + Picket officer */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
                <section className="flex min-w-0 flex-col gap-3.5 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-ink">
                            Omzet minggu ini
                        </h2>
                        <Link
                            href="/admin-jurusan/reports"
                            className="text-xs font-bold text-brand hover:underline"
                        >
                            Buka laporan
                        </Link>
                    </div>

                    <div className="grid h-[230px] grid-cols-5 items-end gap-3 pt-4">
                        {weekly.map((point) => {
                            const ratio =
                                point.revenue > 0
                                    ? Math.max(
                                          14,
                                          Math.round(
                                              (point.revenue / maxWeekly) * 150,
                                          ),
                                      )
                                    : 4;

                            return (
                                <div
                                    key={point.date}
                                    className="flex h-full flex-col items-center justify-end gap-2"
                                >
                                    <span
                                        className={cn(
                                            'truncate text-[10px] font-bold tabular-nums',
                                            point.is_today
                                                ? 'text-brand'
                                                : 'text-subtle',
                                        )}
                                    >
                                        {point.is_future || point.revenue === 0
                                            ? '—'
                                            : formatCompactRupiah(
                                                  point.revenue,
                                              )}
                                    </span>
                                    <div
                                        className={cn(
                                            'w-full rounded-t-[10px] rounded-b-[4px] transition-all',
                                            point.is_today
                                                ? 'bg-brand'
                                                : point.revenue > 0
                                                  ? 'bg-[#C7D2FE]'
                                                  : 'bg-[#F1F5F9]',
                                        )}
                                        style={{ height: `${ratio}px` }}
                                    />
                                    <span className="text-[11px] font-semibold text-subtle">
                                        {point.day}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="flex min-w-0 flex-col gap-3.5 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-ink">
                            Petugas piket
                        </h2>
                        <Link
                            href="/admin-jurusan/picket-officer/create"
                            className="text-xs font-bold text-brand hover:underline"
                        >
                            Lihat akun
                        </Link>
                    </div>

                    {picket ? (
                        <>
                            <div className="flex items-center gap-3">
                                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-brand text-base font-extrabold text-white">
                                    {initialsOf(picket.name)}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-base font-extrabold text-ink">
                                        {picket.name}
                                    </p>
                                    <p className="truncate text-xs font-medium text-subtle">
                                        {picket.email}
                                        {picket.class_name
                                            ? ` · ${picket.class_name}`
                                            : ''}
                                    </p>
                                </div>
                                <span className="shrink-0 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
                                    Bertugas
                                </span>
                            </div>

                            <div className="space-y-2.5 rounded-[24px] bg-[#F8FAFC] p-4 text-[13px]">
                                <div className="flex items-center justify-between gap-3">
                                    <span className="font-medium text-subtle">
                                        Unit produksi
                                    </span>
                                    <span className="truncate font-extrabold text-ink">
                                        {up?.name ?? '-'}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="font-medium text-subtle">
                                        Menunggu verifikasi
                                    </span>
                                    <span className="font-extrabold text-ink tabular-nums">
                                        {dashboard.awaiting_receive} titipan
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="font-medium text-subtle">
                                        Kas POS hari ini
                                    </span>
                                    <span className="font-extrabold text-ink tabular-nums">
                                        {formatRupiah(picket.today_cash)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-3">
                                    <span className="font-medium text-subtle">
                                        Laporan hari ini
                                    </span>
                                    <span
                                        className={cn(
                                            'font-extrabold',
                                            dashboard.report_status.code ===
                                                'submitted'
                                                ? 'text-[#15803D]'
                                                : 'text-ink',
                                        )}
                                    >
                                        {dashboard.report_status.code ===
                                            'submitted' &&
                                        dashboard.report_status.submitted_at
                                            ? `Terkirim ${formatTime(dashboard.report_status.submitted_at)}`
                                            : 'Belum dikirim'}
                                    </span>
                                </div>
                            </div>

                            <div className="mt-auto grid grid-cols-2 gap-2">
                                <Link
                                    href="/admin-jurusan/up-jurusan"
                                    className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-[13px] font-bold text-ink transition-colors hover:bg-canvas"
                                >
                                    <Store
                                        className="size-[15px]"
                                        aria-hidden="true"
                                    />
                                    UP Jurusan
                                </Link>
                                {dashboard.report_status.code ===
                                'submitted' ? (
                                    <Link
                                        href="/admin-jurusan/reports"
                                        className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-[13px] font-bold text-ink transition-colors hover:bg-canvas"
                                    >
                                        <Receipt
                                            className="size-[15px]"
                                            aria-hidden="true"
                                        />
                                        Cek laporan
                                    </Link>
                                ) : (
                                    <RemindReportDialog
                                        officer={picket}
                                        unitName={
                                            dashboard.up_jurusan?.name ??
                                            'UP Jurusan'
                                        }
                                    >
                                        <button
                                            type="button"
                                            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-ink px-4 text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                        >
                                            <BellRing
                                                className="size-[15px]"
                                                aria-hidden="true"
                                            />
                                            Ingatkan laporan
                                        </button>
                                    </RemindReportDialog>
                                )}
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] p-6 text-center">
                            <p className="text-sm font-bold text-ink">
                                Belum ada petugas piket
                            </p>
                            <p className="mt-1 text-xs text-subtle">
                                Buat satu akun petugas piket untuk
                                mengoperasikan POS UP Jurusan.
                            </p>
                            <Link
                                href="/admin-jurusan/picket-officer/create"
                                className="mt-4 inline-flex h-10 items-center justify-center rounded-full bg-ink px-5 text-xs font-bold text-white hover:bg-ink/90"
                            >
                                Buat akun piket
                            </Link>
                        </div>
                    )}
                </section>
            </div>

            {/* Row Bottom: New consignment requests + Stock attention */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
                <section className="flex min-w-0 flex-col gap-2.5 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-2 pb-1">
                        <h2 className="text-base font-bold text-ink">
                            Permintaan titipan terbaru
                        </h2>
                        <Link
                            href="/admin-jurusan/consignments"
                            className="text-xs font-bold text-brand hover:underline"
                        >
                            Buka titipan
                        </Link>
                    </div>

                    {dashboard.recent_requests.length === 0 ? (
                        <div className="rounded-[24px] bg-[#F8FAFC] px-4 py-8 text-center">
                            <p className="text-sm font-bold text-ink">
                                Belum ada permintaan titip barang
                            </p>
                            <p className="mt-1 text-xs text-subtle">
                                Permintaan seller akan muncul di sini setelah
                                mereka mengajukan titip ke UP Jurusan.
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-2">
                            {dashboard.recent_requests.map((item) => (
                                <div
                                    key={item.id}
                                    className="flex flex-wrap items-center gap-3 rounded-[24px] bg-[#F8FAFC] py-2 pr-2 pl-3.5 sm:flex-nowrap sm:rounded-full"
                                >
                                    <Handshake
                                        className="size-[15px] shrink-0 text-brand"
                                        aria-hidden="true"
                                    />
                                    <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ink sm:w-[200px] sm:flex-none">
                                        {item.product_name}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-subtle">
                                        {item.seller_name} ·{' '}
                                        {item.requested_quantity} pcs
                                        {typeof item.unit_price === 'number'
                                            ? ` · ${formatRupiah(item.unit_price)}`
                                            : ''}
                                    </span>
                                    <Link
                                        href={item.href}
                                        className="inline-flex shrink-0 items-center justify-center rounded-full bg-ink px-3.5 py-1.5 text-[11px] font-bold text-white transition-opacity hover:opacity-90"
                                    >
                                        Tinjau
                                    </Link>
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                <section className="flex min-w-0 flex-col gap-3 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-ink">
                            Perhatian stok
                        </h2>
                        <Link
                            href="/admin-jurusan/up-jurusan"
                            className="text-xs font-bold text-brand hover:underline"
                        >
                            UP Jurusan
                        </Link>
                    </div>

                    {lowStock.length === 0 ? (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-8 text-center">
                            <p className="text-sm font-bold text-ink">
                                Belum ada produk UP
                            </p>
                            <p className="mt-1 text-xs text-subtle">
                                Tambahkan produk di halaman UP Jurusan untuk
                                memantau stok.
                            </p>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3.5 pt-1">
                            {lowStock.map((item) => {
                                const pct = Math.min(
                                    100,
                                    Math.max(
                                        8,
                                        Math.round(
                                            (item.stock / item.max_stock) * 100,
                                        ),
                                    ),
                                );
                                const colorClass =
                                    item.level === 'critical'
                                        ? 'text-[#DC2626]'
                                        : item.level === 'low'
                                          ? 'text-[#F59E0B]'
                                          : 'text-brand';
                                const barClass =
                                    item.level === 'critical'
                                        ? 'bg-[#DC2626]'
                                        : item.level === 'low'
                                          ? 'bg-[#F59E0B]'
                                          : 'bg-brand';

                                return (
                                    <div
                                        key={item.id}
                                        className="flex flex-col gap-1.5"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="truncate text-[13px] font-bold text-ink">
                                                {item.name}
                                            </span>
                                            <span
                                                className={cn(
                                                    'shrink-0 text-xs font-bold tabular-nums',
                                                    colorClass,
                                                )}
                                            >
                                                sisa {item.stock} pcs
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F1F5F9]">
                                            <div
                                                className={cn(
                                                    'h-full rounded-full',
                                                    barClass,
                                                )}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            </div>
        </WorkspacePage>
    );
}

AdminJurusanDashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: '/admin-jurusan/dashboard' }],
};
