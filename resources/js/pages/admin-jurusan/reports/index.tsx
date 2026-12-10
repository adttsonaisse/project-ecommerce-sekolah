import { Head, Link, router } from '@inertiajs/react';
import { CalendarDays, Download, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { ExportDialog, PDF_OR_EXCEL } from '@/components/export-dialog';
import type { ExportSection, ExportValues } from '@/components/export-dialog';
import {
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
} from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { downloadReportCsv, printReportPdf } from '@/lib/report-file';
import type { ReportTable } from '@/lib/report-file';
import { cn } from '@/lib/utils';

type DailyReport = {
    id: number;
    report_date?: string;
    picket_name: string;
    up_jurusan_name: string;
    transactions_count?: number;
    total_sold: number;
    total_revenue: number;
    submitted_at: string | null;
};

type Analytics = {
    revenue: number;
    transactions: number;
    avg_basket: number;
    reports_submitted: number;
    items_sold: number;
    daily_chart: {
        label: string;
        date: string;
        revenue: number;
        is_today: boolean;
    }[];
    channel_split: {
        total: number;
        pos_amount: number;
        pos_pct: number;
        online_amount: number;
        online_pct: number;
        top_product: { name: string; sold: number } | null;
    };
};

type Props = {
    upJurusanName?: string | null;
    filters: {
        date: string;
        period?: 'today' | 'week' | 'month' | 'semester';
        has_date_filter?: boolean;
    };
    summary: {
        reports: number;
        pickets: number;
        items_sold: number;
        gross_amount: number;
    };
    analytics?: Analytics;
    reports: {
        data: DailyReport[];
        total?: number;
        links?: { url: string | null; label: string; active: boolean }[];
    };
};

const PERIOD_TABS = [
    { key: 'today', label: 'Hari ini' },
    { key: 'week', label: 'Minggu ini' },
    { key: 'month', label: 'Bulan ini' },
    { key: 'semester', label: 'Semester' },
] as const;

const EXPORT_SECTIONS: ExportSection[] = [
    {
        key: 'include',
        label: 'Yang disertakan',
        type: 'check',
        options: [
            { value: 'daily', label: 'Omzet harian' },
            { value: 'channels', label: 'Pembagian kasir & online' },
            { value: 'officers', label: 'Laporan petugas di halaman ini' },
        ],
    },
    PDF_OR_EXCEL,
];

function formatCompactRupiah(value: number): string {
    if (value >= 1_000_000) {
        return `Rp ${(value / 1_000_000).toFixed(1).replace('.', ',')} jt`;
    }

    return formatRupiah(value);
}

function formatReportDate(value: string | undefined): string {
    if (!value) {
        return '-';
    }

    return new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
    }).format(new Date(value));
}

function formatSubmittedTime(value: string | null): string {
    if (!value) {
        return '-';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
}

export default function AdminJurusanReports({
    upJurusanName,
    filters,
    summary,
    analytics,
    reports,
}: Props) {
    const [date, setDate] = useState(filters.date);
    const [exportOpen, setExportOpen] = useState(false);
    const activePeriod = filters.period ?? 'month';

    const stats: Analytics = analytics ?? {
        revenue: summary.gross_amount,
        transactions: summary.reports,
        avg_basket: 0,
        reports_submitted: summary.reports,
        items_sold: summary.items_sold,
        daily_chart: [],
        channel_split: {
            total: summary.gross_amount,
            pos_amount: summary.gross_amount,
            pos_pct: summary.gross_amount > 0 ? 100 : 0,
            online_amount: 0,
            online_pct: 0,
            top_product: null,
        },
    };

    const maxBar = Math.max(
        1,
        ...stats.daily_chart.map((point) => point.revenue),
    );
    const periodLabel =
        PERIOD_TABS.find((t) => t.key === activePeriod)?.label ?? 'Bulan ini';

    const exportReport = (values: ExportValues) => {
        const tables: Record<string, ReportTable> = {
            daily: {
                title: 'Omzet harian',
                head: ['Hari', 'Omzet (Rp)'],
                rows: stats.daily_chart.map((point) => [
                    point.date,
                    point.revenue,
                ]),
            },
            channels: {
                title: 'Penjualan per kanal',
                head: ['Kanal', 'Omzet (Rp)', 'Porsi (%)'],
                rows: [
                    [
                        'Kasir POS',
                        stats.channel_split.pos_amount,
                        stats.channel_split.pos_pct,
                    ],
                    [
                        'Online',
                        stats.channel_split.online_amount,
                        stats.channel_split.online_pct,
                    ],
                ],
            },
            officers: {
                title: 'Laporan harian petugas',
                head: [
                    'Tanggal',
                    'Petugas',
                    'Transaksi',
                    'Terjual',
                    'Omzet (Rp)',
                ],
                rows: reports.data.map((report) => [
                    report.report_date ?? '',
                    report.picket_name,
                    report.transactions_count ?? 0,
                    report.total_sold,
                    report.total_revenue,
                ]),
            },
        };
        const included = values.include.map((key) => tables[key]);
        const period = filters.has_date_filter ? filters.date : periodLabel;

        if (values.format[0] === 'pdf') {
            printReportPdf(
                `Laporan ${upJurusanName ?? 'UP Jurusan'}`,
                `${period} · omzet ${formatRupiah(stats.revenue)} · ${stats.transactions} transaksi`,
                included,
            );
        } else {
            downloadReportCsv(`laporan-up-${filters.date}`, included);
        }
    };

    const selectPeriod = (period: string) => {
        router.get(
            '/admin-jurusan/reports',
            { period },
            { preserveState: true },
        );
    };

    const applyDate = (nextDate: string) => {
        setDate(nextDate);
        router.get(
            '/admin-jurusan/reports',
            { date: nextDate },
            { preserveState: true },
        );
    };

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <Head title="Laporan UP Jurusan" />

            <ExportDialog
                open={exportOpen}
                onOpenChange={setExportOpen}
                title="Ekspor laporan"
                description={`${upJurusanName ?? 'UP Jurusan'} · ${filters.has_date_filter ? formatReportDate(filters.date) : periodLabel}`}
                sections={EXPORT_SECTIONS}
                submitLabel={(values) =>
                    values.format[0] === 'pdf' ? 'Ekspor PDF' : 'Ekspor Excel'
                }
                onExport={exportReport}
            />

            <WorkspaceHeader
                title="Laporan"
                description={`Laporan harian dan penjualan ${upJurusanName ?? 'UP Jurusan'}`}
                actions={
                    <button
                        type="button"
                        onClick={() => setExportOpen(true)}
                        className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-canvas"
                    >
                        <Download className="size-[15px]" aria-hidden="true" />
                        Ekspor laporan
                    </button>
                }
            />

            {/* Toolbar: Period Tabs + Date Picker */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1 rounded-full bg-white p-1">
                    {PERIOD_TABS.map((tab) => {
                        const active =
                            !filters.has_date_filter &&
                            activePeriod === tab.key;

                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => selectPeriod(tab.key)}
                                className={cn(
                                    'rounded-full px-3.5 py-2 text-xs font-bold transition-colors',
                                    active
                                        ? 'bg-ink text-white'
                                        : 'text-subtle hover:text-ink',
                                )}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                <label className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-bold text-ink">
                    <CalendarDays
                        className="size-4 shrink-0 text-subtle"
                        aria-hidden="true"
                    />
                    <input
                        type="date"
                        value={date}
                        onChange={(e) => applyDate(e.target.value)}
                        aria-label="Pilih tanggal laporan"
                        className="bg-transparent text-[13px] font-bold text-ink outline-none"
                    />
                </label>
            </div>

            {/* 4 KPI Cards (matches Dept Reports in SmeCart.pen) */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="flex flex-col gap-1 rounded-[28px] bg-brand px-5 py-4 text-white">
                    <span className="text-xs font-semibold text-[#C7D2FE]">
                        Omzet ·{' '}
                        {filters.has_date_filter ? filters.date : periodLabel}
                    </span>
                    <span className="text-2xl font-extrabold tabular-nums">
                        {formatCompactRupiah(stats.revenue)}
                    </span>
                    <span className="text-[11px] font-semibold text-[#C7D2FE]">
                        omzet UP & komisi titipan
                    </span>
                </div>

                <div className="flex flex-col gap-1 rounded-[28px] bg-white px-5 py-4">
                    <span className="text-xs font-semibold text-subtle">
                        Transaksi
                    </span>
                    <span className="text-2xl font-extrabold text-ink tabular-nums">
                        {stats.transactions}
                    </span>
                    <span className="text-[11px] font-semibold text-[#15803D]">
                        rata-rata {formatRupiah(stats.avg_basket)}
                    </span>
                </div>

                <div className="flex flex-col gap-1 rounded-[28px] bg-white px-5 py-4">
                    <span className="text-xs font-semibold text-subtle">
                        Laporan masuk
                    </span>
                    <span className="text-2xl font-extrabold text-ink tabular-nums">
                        {stats.reports_submitted}
                    </span>
                    <span className="text-[11px] font-semibold text-subtle">
                        tutup harian petugas piket
                    </span>
                </div>

                <div className="flex flex-col gap-1 rounded-[28px] bg-white px-5 py-4">
                    <span className="text-xs font-semibold text-subtle">
                        Item terjual
                    </span>
                    <span className="text-2xl font-extrabold text-ink tabular-nums">
                        {stats.items_sold}
                    </span>
                    <span className="text-[11px] font-semibold text-subtle">
                        total unit terjual
                    </span>
                </div>
            </div>

            {/* Charts Row: Daily revenue + Payment/channel split */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
                <section className="flex min-w-0 flex-col gap-3.5 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-ink">
                            Omzet harian
                        </h2>
                        <span className="text-xs font-bold text-brand">
                            7 hari terakhir
                        </span>
                    </div>

                    {stats.daily_chart.length === 0 ? (
                        <div className="flex h-[220px] items-center justify-center rounded-[24px] bg-[#F8FAFC] text-xs font-medium text-subtle">
                            Belum ada data omzet harian.
                        </div>
                    ) : (
                        <div className="grid h-[230px] grid-cols-7 items-end gap-2.5 pt-4">
                            {stats.daily_chart.map((point) => {
                                const height =
                                    point.revenue > 0
                                        ? Math.max(
                                              14,
                                              Math.round(
                                                  (point.revenue / maxBar) *
                                                      155,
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
                                            {point.revenue > 0
                                                ? Math.round(
                                                      point.revenue / 1000,
                                                  )
                                                : '—'}
                                        </span>
                                        <div
                                            className={cn(
                                                'w-full rounded-t-[10px] rounded-b-[4px]',
                                                point.is_today
                                                    ? 'bg-brand'
                                                    : point.revenue > 0
                                                      ? 'bg-[#C7D2FE]'
                                                      : 'bg-[#F1F5F9]',
                                            )}
                                            style={{ height: `${height}px` }}
                                        />
                                        <span className="truncate text-[11px] font-semibold text-subtle">
                                            {point.label}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                <section className="flex min-w-0 flex-col gap-3.5 rounded-[32px] bg-white p-6">
                    <h2 className="text-base font-bold text-ink">
                        Kanal penjualan · {periodLabel}
                    </h2>

                    <p className="text-[28px] leading-tight font-extrabold text-ink tabular-nums">
                        {formatCompactRupiah(stats.channel_split.total)}
                    </p>

                    <div className="flex h-3.5 w-full gap-1 overflow-hidden rounded-full bg-[#F1F5F9]">
                        {stats.channel_split.pos_pct > 0 && (
                            <div
                                className="h-full rounded-l-full bg-brand"
                                style={{
                                    width: `${stats.channel_split.pos_pct}%`,
                                }}
                            />
                        )}
                        {stats.channel_split.online_pct > 0 && (
                            <div
                                className="h-full rounded-r-full bg-[#C7D2FE]"
                                style={{
                                    width: `${stats.channel_split.online_pct}%`,
                                }}
                            />
                        )}
                    </div>

                    <div className="space-y-2.5 text-[13px]">
                        <div className="flex items-center gap-2.5">
                            <span className="size-2.5 shrink-0 rounded-full bg-brand" />
                            <span className="min-w-0 flex-1 font-semibold text-ink">
                                Kasir POS (Tunai)
                            </span>
                            <span className="font-extrabold text-ink tabular-nums">
                                {formatCompactRupiah(
                                    stats.channel_split.pos_amount,
                                )}
                            </span>
                            <span className="w-10 text-right font-medium text-subtle tabular-nums">
                                {stats.channel_split.pos_pct}%
                            </span>
                        </div>

                        <div className="flex items-center gap-2.5">
                            <span className="size-2.5 shrink-0 rounded-full bg-[#C7D2FE]" />
                            <span className="min-w-0 flex-1 font-semibold text-ink">
                                Pesanan Online
                            </span>
                            <span className="font-extrabold text-ink tabular-nums">
                                {formatCompactRupiah(
                                    stats.channel_split.online_amount,
                                )}
                            </span>
                            <span className="w-10 text-right font-medium text-subtle tabular-nums">
                                {stats.channel_split.online_pct}%
                            </span>
                        </div>
                    </div>

                    <div className="flex-1" />

                    <p className="text-xs font-semibold text-subtle">
                        {stats.channel_split.top_product
                            ? `Terlaris: ${stats.channel_split.top_product.name} · ${stats.channel_split.top_product.sold} terjual`
                            : 'Belum ada penjualan pada periode ini'}
                    </p>
                </section>
            </div>

            {/* Bottom Full-Width Table: Daily reports from the picket officer */}
            <section className="flex min-w-0 flex-col gap-2 rounded-[32px] bg-white p-6">
                <div className="flex items-center justify-between gap-2 pb-1">
                    <h2 className="text-base font-bold text-ink">
                        Laporan harian dari petugas piket
                    </h2>
                    {filters.has_date_filter && (
                        <button
                            type="button"
                            onClick={() => selectPeriod('month')}
                            className="text-xs font-bold text-brand hover:underline"
                        >
                            Lihat semua bulan ini
                        </button>
                    )}
                </div>

                {reports.data.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-10 text-center">
                        <span className="grid size-11 place-items-center rounded-full bg-brand-soft text-brand">
                            <ReceiptText
                                className="size-5"
                                aria-hidden="true"
                            />
                        </span>
                        <p className="mt-3 text-sm font-bold text-ink">
                            Belum ada laporan masuk
                        </p>
                        <p className="mt-1 text-xs text-subtle">
                            Petugas piket belum mengirim laporan pada rentang
                            yang dipilih.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="hidden grid-cols-[minmax(0,1fr)_150px_100px_110px_100px_104px] gap-3 px-3.5 py-1 text-[11px] font-bold text-subtle md:grid">
                            <span>Tanggal · Petugas</span>
                            <span>Dikirim</span>
                            <span>Transaksi</span>
                            <span>Item terjual</span>
                            <span>Omzet</span>
                            <span>Status</span>
                        </div>

                        <div className="flex flex-col gap-2">
                            {reports.data.map((report) => (
                                <Link
                                    key={report.id}
                                    href={`/admin-jurusan/reports/${report.id}`}
                                    className="grid grid-cols-1 items-center gap-2 rounded-[20px] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px] transition-colors hover:bg-canvas md:grid-cols-[minmax(0,1fr)_150px_100px_110px_100px_104px] md:gap-3 md:rounded-full"
                                >
                                    <span className="truncate font-bold text-ink">
                                        {formatReportDate(
                                            report.report_date ??
                                                report.submitted_at ??
                                                undefined,
                                        )}{' '}
                                        ·{' '}
                                        <span className="font-medium text-subtle">
                                            {report.picket_name}
                                        </span>
                                    </span>
                                    <span className="font-medium text-subtle">
                                        {formatSubmittedTime(
                                            report.submitted_at,
                                        )}
                                    </span>
                                    <span className="font-medium text-ink tabular-nums">
                                        {report.transactions_count ?? 0} trx
                                    </span>
                                    <span className="font-medium text-ink tabular-nums">
                                        {report.total_sold} item
                                    </span>
                                    <span className="font-extrabold text-ink tabular-nums">
                                        {formatRupiah(report.total_revenue)}
                                    </span>
                                    <span>
                                        <span className="inline-flex rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
                                            Terkirim
                                        </span>
                                    </span>
                                </Link>
                            ))}
                        </div>
                    </>
                )}

                <WorkspacePagination
                    links={reports.links}
                    total={reports.total}
                    itemLabel="laporan"
                />
            </section>
        </WorkspacePage>
    );
}

AdminJurusanReports.layout = {
    breadcrumbs: [{ title: 'Laporan', href: '/admin-jurusan/reports' }],
};
