import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowUpRight,
    Coins,
    FileDown,
    FileSpreadsheet,
    FileText,
    GitCompare,
    Package,
    Receipt,
    Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { ExportDialog } from '@/components/export-dialog';
import type { ExportSection } from '@/components/export-dialog';
import { WorkspaceHeader, WorkspacePage } from '@/components/workspace';
import { cn } from '@/lib/utils';
import { index as sellerOrdersIndex } from '@/routes/seller/orders';
import { exportMethod as sellerProductsExport } from '@/routes/seller/products';
import { index as sellerReportsIndex } from '@/routes/seller/reports';

type Period = 'week' | 'month' | 'semester' | 'year';

type Report = {
    period: Period;
    label: string;
    compare_label: string;
    range: { from: string; to: string };
    kpis: {
        key: 'revenue' | 'items' | 'orders' | 'cancelled';
        label: string;
        value: number;
        delta: number | null;
    }[];
    buckets: {
        label: string;
        online: number;
        consigned: number;
        pos: number;
        total: number;
    }[];
    slots: {
        items: { key: string; label: string; share: number }[];
        break_share: number;
    };
    classes: { name: string; orders: number; revenue: number }[];
    payments: {
        items: { key: string; label: string; value: number; share: number }[];
        cash_share: number;
        previous_cash_share: number | null;
    };
};

const PERIODS: { value: Period; label: string }[] = [
    { value: 'week', label: 'Minggu' },
    { value: 'month', label: 'Bulan' },
    { value: 'semester', label: 'Semester' },
    { value: 'year', label: 'Tahun' },
];

const SEGMENTS = [
    { key: 'pos', label: 'Kasir UP Jurusan', color: '#A5B4FC' },
    { key: 'consigned', label: 'Titipan online', color: '#0F172A' },
    { key: 'online', label: 'Online toko', color: '#4F46E5' },
] as const;

const PAYMENT_COLORS = ['#4F46E5', '#0F172A', '#A5B4FC', '#CBD5E1'];

const rupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`;

function shortRupiah(value: number): string {
    if (value >= 1_000_000) {
        return `Rp ${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
    }

    if (value >= 1_000) {
        return `Rp ${(value / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
    }

    return rupiah(value);
}

function kpiValue(kpi: Report['kpis'][number]) {
    return kpi.key === 'revenue' || kpi.key === 'cancelled'
        ? shortRupiah(kpi.value)
        : kpi.value.toLocaleString('id-ID');
}

function deltaLabel(delta: number | null) {
    if (delta === null) {
        return 'baru';
    }

    const rounded = Math.round(delta);

    return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${Math.abs(rounded)}%`;
}

function escapeHtml(value: string) {
    return value.replace(
        /[&<>"']/g,
        (char) =>
            ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            })[char] ?? char,
    );
}

type CsvRow = (string | number)[];

const summaryRows = (report: Report): CsvRow[] => [
    [],
    ['Ringkasan', 'Nilai', 'Perubahan'],
    ...report.kpis.map((kpi) => [kpi.label, kpi.value, deltaLabel(kpi.delta)]),
];

const bucketRows = (report: Report): CsvRow[] => [
    [],
    ['Periode', 'Online toko', 'Titipan online', 'Kasir UP Jurusan', 'Total'],
    ...report.buckets.map((bucket) => [
        bucket.label,
        bucket.online,
        bucket.consigned,
        bucket.pos,
        bucket.total,
    ]),
];

const classRows = (report: Report): CsvRow[] => [
    [],
    ['Kelas', 'Pesanan', 'Pendapatan'],
    ...report.classes.map((item) => [item.name, item.orders, item.revenue]),
];

const paymentRows = (report: Report): CsvRow[] => [
    [],
    ['Metode bayar', 'Nilai', 'Porsi (%)'],
    ...report.payments.items.map((item) => [
        item.label,
        item.value,
        item.share,
    ]),
];

const EXPORT_SECTIONS: ExportSection[] = [
    {
        key: 'include',
        label: 'Yang disertakan',
        type: 'check',
        options: [
            { value: 'summary', label: 'Ringkasan penjualan' },
            { value: 'buckets', label: 'Pendapatan per periode' },
            { value: 'classes', label: 'Kelas pembeli teratas' },
            { value: 'payments', label: 'Metode pembayaran' },
        ],
    },
    {
        key: 'format',
        label: 'Format',
        type: 'choice',
        options: [
            {
                value: 'pdf',
                label: 'PDF',
                description: 'Untuk guru / sekolah',
                icon: FileText,
            },
            {
                value: 'csv',
                label: 'Excel',
                description: 'Angka mentah (.csv)',
                icon: FileSpreadsheet,
            },
        ],
    },
];

function exportCsv(report: Report, include: string[]) {
    const has = (part: string) => include.includes(part);
    const rows: CsvRow[] = [
        ['Laporan SmeCart', report.label],
        ...(has('summary') ? summaryRows(report) : []),
        ...(has('buckets') ? bucketRows(report) : []),
        ...(has('classes') ? classRows(report) : []),
        ...(has('payments') ? paymentRows(report) : []),
    ];
    const csv = rows
        .map((row) =>
            row
                .map((cell) => `"${String(cell).replace(/"/g, '""')}"`)
                .join(','),
        )
        .join('\n');
    const url = URL.createObjectURL(
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-smecart-${report.range.from}.csv`;
    link.click();
    URL.revokeObjectURL(url);
}

function printReport(report: Report, include: string[]) {
    const has = (part: string) => include.includes(part);
    const sheet = window.open('', '_blank', 'width=820,height=900');

    if (!sheet) {
        return;
    }

    const table = (head: string[], body: (string | number)[][]) =>
        `<table><thead><tr>${head.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('')}</tr></thead><tbody>${body
            .map(
                (row) =>
                    `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell))}</td>`).join('')}</tr>`,
            )
            .join('')}</tbody></table>`;

    sheet.document
        .write(`<!doctype html><html><head><title>Laporan ${escapeHtml(report.label)}</title>
<style>body{font-family:system-ui,sans-serif;color:#0F172A;padding:32px}h1{font-size:24px;margin:0}
p{color:#64748B;margin:4px 0 24px}h2{font-size:15px;margin:24px 0 8px}table{width:100%;border-collapse:collapse;font-size:12px}
th{text-align:left;color:#64748B;font-weight:700;border-bottom:1px solid #E2E8F0;padding:6px 4px}
td{padding:6px 4px;border-bottom:1px solid #F1F5F9}</style></head><body>
<h1>Laporan penjualan</h1><p>${escapeHtml(report.label)} · dibanding ${escapeHtml(report.compare_label)}</p>
${
    !has('summary')
        ? ''
        : `<h2>Ringkasan</h2>${table(
              ['Metrik', 'Nilai', 'Perubahan'],
              report.kpis.map((kpi) => [
                  kpi.label,
                  kpi.key === 'revenue' || kpi.key === 'cancelled'
                      ? rupiah(kpi.value)
                      : kpi.value.toLocaleString('id-ID'),
                  deltaLabel(kpi.delta),
              ]),
          )}`
}
${
    !has('buckets')
        ? ''
        : `<h2>Pendapatan per periode</h2>${table(
              ['Periode', 'Online toko', 'Titipan online', 'Kasir UP', 'Total'],
              report.buckets.map((bucket) => [
                  bucket.label,
                  rupiah(bucket.online),
                  rupiah(bucket.consigned),
                  rupiah(bucket.pos),
                  rupiah(bucket.total),
              ]),
          )}`
}
${
    !has('classes')
        ? ''
        : `<h2>Kelas pembeli teratas</h2>${table(
              ['Kelas', 'Pesanan', 'Pendapatan'],
              report.classes.map((item) => [
                  item.name,
                  item.orders,
                  rupiah(item.revenue),
              ]),
          )}`
}
${
    !has('payments')
        ? ''
        : `<h2>Metode pembayaran</h2>${table(
              ['Metode', 'Nilai', 'Porsi'],
              report.payments.items.map((item) => [
                  item.label,
                  rupiah(item.value),
                  `${item.share}%`,
              ]),
          )}`
}
<script>window.onload=function(){window.print()}</script></body></html>`);
    sheet.document.close();
}

export default function SellerReportsIndex({ report }: { report: Report }) {
    const [loading, setLoading] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);

    const switchPeriod = (period: Period) => {
        if (period === report.period) {
            return;
        }

        router.get(
            sellerReportsIndex(),
            { period },
            {
                preserveScroll: true,
                preserveState: true,
                replace: true,
                onStart: () => setLoading(true),
                onFinish: () => setLoading(false),
            },
        );
    };

    return (
        <WorkspacePage className="space-y-[18px]">
            <Head title="Laporan" />

            <ExportDialog
                open={exportOpen}
                onOpenChange={setExportOpen}
                title="Ekspor laporan"
                description={`${report.label} · dibanding ${report.compare_label}`}
                sections={EXPORT_SECTIONS}
                submitLabel={(values) =>
                    values.format[0] === 'pdf' ? 'Ekspor PDF' : 'Ekspor Excel'
                }
                onExport={(values) =>
                    values.format[0] === 'pdf'
                        ? printReport(report, values.include)
                        : exportCsv(report, values.include)
                }
            />

            <WorkspaceHeader
                title="Laporan"
                description={`${report.label} · penjualan online & kasir UP Jurusan`}
                actions={
                    <>
                        <button
                            type="button"
                            onClick={() => setExportOpen(true)}
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-[18px] text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <FileDown className="size-4" aria-hidden="true" />
                            Ekspor laporan
                        </button>
                    </>
                }
            />

            <div className="flex flex-wrap items-center gap-2">
                <div
                    className="flex gap-1 rounded-full bg-white p-1"
                    role="group"
                    aria-label="Periode laporan"
                >
                    {PERIODS.map((period) => (
                        <button
                            key={period.value}
                            type="button"
                            aria-pressed={report.period === period.value}
                            onClick={() => switchPeriod(period.value)}
                            className={cn(
                                'rounded-full px-4 py-2 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                report.period === period.value
                                    ? 'bg-ink text-white'
                                    : 'text-subtle hover:text-ink',
                            )}
                        >
                            {period.label}
                        </button>
                    ))}
                </div>
                <span className="hidden flex-1 sm:block" />
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13px] font-semibold text-ink">
                    <GitCompare className="size-3.5" aria-hidden="true" />
                    vs {report.compare_label}
                </span>
            </div>

            <div
                className={cn(
                    'space-y-[18px] transition-opacity',
                    loading && 'opacity-60',
                )}
                aria-busy={loading}
            >
                <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                    {report.kpis.map((kpi, index) => (
                        <div
                            key={kpi.key}
                            className={cn(
                                'flex min-w-0 items-center gap-3 rounded-full py-3 pr-3 pl-5 sm:py-4 sm:pr-4 sm:pl-[26px]',
                                index === 0 ? 'bg-ink' : 'bg-white',
                            )}
                        >
                            <div className="min-w-0 flex-1">
                                <p
                                    className={cn(
                                        'truncate text-xs font-semibold',
                                        index === 0
                                            ? 'text-[#94A3B8]'
                                            : 'text-subtle',
                                    )}
                                >
                                    {kpi.label}
                                </p>
                                <p
                                    className={cn(
                                        'truncate text-lg font-extrabold tabular-nums sm:text-[22px]',
                                        index === 0 ? 'text-white' : 'text-ink',
                                    )}
                                >
                                    {kpiValue(kpi)}
                                </p>
                            </div>
                            <span
                                className={cn(
                                    'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums',
                                    index === 0
                                        ? 'bg-brand text-white'
                                        : 'bg-brand-soft text-[#4338CA]',
                                )}
                                title={`Dibanding ${report.compare_label}`}
                            >
                                {deltaLabel(kpi.delta)}
                            </span>
                        </div>
                    ))}
                </div>

                <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                    <RevenueCard report={report} />
                    <SlotsCard report={report} />
                </div>

                <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_300px]">
                    <ClassesCard report={report} />
                    <PaymentsCard report={report} />
                    <DownloadsCard
                        report={report}
                        onExport={() => setExportOpen(true)}
                    />
                </div>
            </div>
        </WorkspacePage>
    );
}

function RevenueCard({ report }: { report: Report }) {
    const max = Math.max(1, ...report.buckets.map((bucket) => bucket.total));
    const best = report.buckets.reduce(
        (top, bucket, index) =>
            bucket.total > (report.buckets[top]?.total ?? 0) ? index : top,
        0,
    );
    const hasData = report.buckets.some((bucket) => bucket.total > 0);

    return (
        <section className="flex min-w-0 flex-col gap-4 rounded-[32px] bg-white p-6">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
                <h2 className="min-w-0 flex-1 text-base font-bold text-ink">
                    Pendapatan per{' '}
                    {report.period === 'week'
                        ? 'hari'
                        : report.period === 'month'
                          ? 'minggu'
                          : 'bulan'}
                </h2>
                {[...SEGMENTS].reverse().map((segment) => (
                    <span
                        key={segment.key}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-subtle"
                    >
                        <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: segment.color }}
                        />
                        {segment.label}
                    </span>
                ))}
            </div>

            <div
                className="-mx-2 [scrollbar-width:none] overflow-x-auto px-2"
                role="img"
                aria-label={`Grafik pendapatan ${report.label}: ${report.buckets
                    .map((bucket) => `${bucket.label} ${rupiah(bucket.total)}`)
                    .join(', ')}`}
            >
                <div
                    className={cn(
                        'flex h-[300px] items-end px-2',
                        report.buckets.length > 7
                            ? 'min-w-[640px] gap-3'
                            : 'gap-4 sm:gap-7',
                    )}
                >
                    {report.buckets.map((bucket, index) => {
                        const height = (bucket.total / max) * 100;

                        return (
                            <div
                                key={bucket.label}
                                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5"
                            >
                                {bucket.total > 0 && (
                                    <span className="text-[11px] font-bold whitespace-nowrap text-ink tabular-nums">
                                        {shortRupiah(bucket.total)}
                                    </span>
                                )}
                                <div
                                    className="flex w-full flex-col gap-[3px] overflow-hidden rounded-[18px]"
                                    style={{
                                        height: `calc(${height}% - 3.75rem)`,
                                        minHeight: bucket.total > 0 ? 8 : 4,
                                    }}
                                >
                                    {bucket.total === 0 ? (
                                        <span className="h-full w-full rounded-[18px] bg-canvas" />
                                    ) : (
                                        SEGMENTS.map((segment) =>
                                            bucket[segment.key] > 0 ? (
                                                <span
                                                    key={segment.key}
                                                    className="w-full"
                                                    style={{
                                                        flexGrow:
                                                            bucket[segment.key],
                                                        flexBasis: 0,
                                                        minHeight: 4,
                                                        backgroundColor:
                                                            segment.color,
                                                    }}
                                                />
                                            ) : null,
                                        )
                                    )}
                                </div>
                                <span className="text-xs font-semibold text-subtle">
                                    {bucket.label}
                                </span>
                                <span
                                    className={cn(
                                        'rounded-full bg-canvas px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap text-subtle',
                                        !(hasData && index === best) &&
                                            'invisible',
                                    )}
                                >
                                    Tertinggi
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}

function SlotsCard({ report }: { report: Report }) {
    const hasData = report.slots.items.some((slot) => slot.share > 0);

    return (
        <section className="flex flex-col gap-4 rounded-[32px] bg-white p-6">
            <h2 className="text-base font-bold text-ink">
                Kapan pembeli belanja
            </h2>
            {report.slots.items.map((slot) => (
                <div key={slot.key} className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-3 text-[13px]">
                        <span className="min-w-0 flex-1 truncate font-semibold text-ink">
                            {slot.label}
                        </span>
                        <span className="font-extrabold text-ink tabular-nums">
                            {slot.share}%
                        </span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-canvas">
                        <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${slot.share}%` }}
                        />
                    </div>
                </div>
            ))}
            <p className="mt-auto flex items-center gap-2 rounded-full bg-brand-soft px-3.5 py-2.5 text-xs font-semibold text-[#3730A3]">
                <Sparkles
                    className="size-3.5 shrink-0 text-brand"
                    aria-hidden="true"
                />
                {hasData
                    ? `${report.slots.break_share}% penjualan terjadi saat jam istirahat`
                    : 'Belum ada penjualan di periode ini'}
            </p>
        </section>
    );
}

function ClassesCard({ report }: { report: Report }) {
    return (
        <section className="flex min-w-0 flex-col gap-2.5 rounded-[32px] bg-white p-6">
            <h2 className="text-base font-bold text-ink">
                Kelas pembeli teratas
            </h2>
            {report.classes.length === 0 ? (
                <p className="rounded-full bg-[#F8FAFC] px-4 py-3 text-xs font-medium text-subtle">
                    Belum ada pesanan online di periode ini.
                </p>
            ) : (
                <ol className="flex flex-col gap-2.5">
                    {report.classes.map((item, index) => (
                        <li
                            key={item.name}
                            className={cn(
                                'flex items-center gap-3 rounded-full py-2 pr-4 pl-2',
                                index === 0 ? 'bg-brand-soft' : 'bg-[#F8FAFC]',
                            )}
                        >
                            <span
                                className={cn(
                                    'grid size-[30px] shrink-0 place-items-center rounded-full text-xs font-extrabold',
                                    index === 0
                                        ? 'bg-brand text-white'
                                        : 'bg-white text-ink',
                                )}
                            >
                                {index + 1}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ink">
                                {item.name}
                            </span>
                            <span className="shrink-0 text-xs font-medium text-subtle">
                                {item.orders.toLocaleString('id-ID')} pesanan
                            </span>
                            <span className="w-20 shrink-0 text-right text-[13px] font-extrabold text-ink tabular-nums">
                                {shortRupiah(item.revenue)}
                            </span>
                        </li>
                    ))}
                </ol>
            )}
        </section>
    );
}

function PaymentsCard({ report }: { report: Report }) {
    const { items, cash_share, previous_cash_share } = report.payments;
    const note =
        previous_cash_share === null
            ? `Pembayaran tunai ${cash_share}% dari pendapatan`
            : cash_share <= previous_cash_share
              ? `Porsi tunai turun dari ${previous_cash_share}% ke ${cash_share}%`
              : `Porsi tunai naik dari ${previous_cash_share}% ke ${cash_share}%`;

    return (
        <section className="flex min-w-0 flex-col gap-3.5 rounded-[32px] bg-white p-6">
            <h2 className="text-base font-bold text-ink">Metode pembayaran</h2>
            {items.length === 0 ? (
                <p className="rounded-full bg-[#F8FAFC] px-4 py-3 text-xs font-medium text-subtle">
                    Belum ada pembayaran di periode ini.
                </p>
            ) : (
                <>
                    <div className="flex h-[22px] gap-[3px] overflow-hidden rounded-full">
                        {items.map((item, index) => (
                            <span
                                key={item.key}
                                style={{
                                    flexGrow: Math.max(item.share, 1),
                                    flexBasis: 0,
                                    backgroundColor:
                                        PAYMENT_COLORS[
                                            index % PAYMENT_COLORS.length
                                        ],
                                }}
                            />
                        ))}
                    </div>
                    <ul className="flex flex-col gap-2.5">
                        {items.map((item, index) => (
                            <li
                                key={item.key}
                                className="flex items-center gap-2.5 text-[13px]"
                            >
                                <span
                                    className="size-2.5 shrink-0 rounded-full"
                                    style={{
                                        backgroundColor:
                                            PAYMENT_COLORS[
                                                index % PAYMENT_COLORS.length
                                            ],
                                    }}
                                />
                                <span className="min-w-0 flex-1 truncate font-medium text-ink">
                                    {item.label}
                                </span>
                                <span className="font-bold text-ink tabular-nums">
                                    {item.share}%
                                </span>
                            </li>
                        ))}
                    </ul>
                    <p className="mt-auto flex items-center gap-2 rounded-full bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#92400E]">
                        <Coins
                            className="size-3.5 shrink-0 text-[#B45309]"
                            aria-hidden="true"
                        />
                        {note}
                    </p>
                </>
            )}
        </section>
    );
}

function DownloadsCard({
    report,
    onExport,
}: {
    report: Report;
    onExport: () => void;
}) {
    const rowClass =
        'flex w-full items-center gap-2.5 rounded-full bg-[#1E293B] py-[9px] pr-3.5 pl-[9px] text-left transition-colors hover:bg-[#334155] focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none';
    const icon = (Icon: typeof Receipt) => (
        <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-white/10">
            <Icon className="size-[13px] text-white" aria-hidden="true" />
        </span>
    );

    return (
        <section className="flex flex-col gap-2.5 rounded-[32px] bg-ink p-6 lg:col-span-2 xl:col-span-1">
            <h2 className="text-base font-bold text-white">Unduh data</h2>
            <button type="button" onClick={onExport} className={rowClass}>
                {icon(FileSpreadsheet)}
                <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-white">
                        Ringkasan periode
                    </span>
                    <span className="block truncate text-[11px] font-medium text-[#94A3B8]">
                        CSV · {report.label}
                    </span>
                </span>
            </button>
            <a href={sellerProductsExport().url} download className={rowClass}>
                {icon(Package)}
                <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-white">
                        Daftar produk
                    </span>
                    <span className="block truncate text-[11px] font-medium text-[#94A3B8]">
                        Excel · stok & harga
                    </span>
                </span>
            </a>
            <Link href={sellerOrdersIndex()} className={rowClass}>
                {icon(Receipt)}
                <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-white">
                        Riwayat pesanan
                    </span>
                    <span className="block truncate text-[11px] font-medium text-[#94A3B8]">
                        Export dari halaman Pesanan
                    </span>
                </span>
                <ArrowUpRight
                    className="size-3.5 shrink-0 text-[#94A3B8]"
                    aria-hidden="true"
                />
            </Link>
        </section>
    );
}

SellerReportsIndex.layout = {
    breadcrumbs: [{ title: 'Laporan', href: sellerReportsIndex() }],
};
