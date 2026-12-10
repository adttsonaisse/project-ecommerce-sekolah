import { Head, router } from '@inertiajs/react';
import {
    Check,
    Download,
    FileText,
    History,
    Package,
    PackageCheck,
    PackagePlus,
    Receipt,
    RotateCcw,
    Wallet,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    EXCEL_OR_CSV,
    ExportDialog,
    downloadFile,
} from '@/components/export-dialog';
import type { ExportSection } from '@/components/export-dialog';
import { WorkspaceHeader, WorkspacePage } from '@/components/workspace';
import { cn } from '@/lib/utils';
import { exportMethod as exportActivityLog } from '@/routes/admin-jurusan/activity-log';

type ActivityLogEntry = {
    id: string;
    occurred_at: string;
    category: 'sale' | 'stock' | 'consignment' | 'report';
    category_label: string;
    icon: string;
    tone: 'brand' | 'ink' | 'amber';
    message: string;
    actor_label: string;
};

type Props = {
    upJurusanName?: string | null;
    filters: {
        category: 'all' | 'sale' | 'stock' | 'consignment' | 'report';
        range: '7d' | '30d' | 'all';
    };
    counts: {
        all: number;
        sale: number;
        stock: number;
        consignment: number;
        report: number;
    };
    entries: ActivityLogEntry[];
};

const CATEGORY_TABS = [
    { key: 'all', label: 'Semua' },
    { key: 'sale', label: 'Penjualan' },
    { key: 'stock', label: 'Stok' },
    { key: 'consignment', label: 'Titipan' },
    { key: 'report', label: 'Laporan' },
] as const;

const RANGE_OPTIONS = [
    { key: '7d', label: '7 hari terakhir' },
    { key: '30d', label: '30 hari terakhir' },
    { key: 'all', label: 'Semua waktu' },
] as const;

const EXPORT_SECTIONS: ExportSection[] = [
    {
        key: 'range',
        label: 'Periode',
        type: 'pill',
        options: [...RANGE_OPTIONS].map(({ key, label }) => ({
            value: key,
            label,
        })),
    },
    {
        key: 'categories',
        label: 'Jenis aktivitas',
        type: 'check',
        options: CATEGORY_TABS.filter((tab) => tab.key !== 'all').map(
            ({ key, label }) => ({ value: key, label }),
        ),
    },
    { ...EXCEL_OR_CSV, initial: 'csv' },
];

function dayGroupLabel(value: string): string {
    const d = new Date(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (d.toDateString() === today.toDateString()) {
        return 'Hari ini';
    }

    if (d.toDateString() === yesterday.toDateString()) {
        return 'Kemarin';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
    }).format(d);
}

function formatTime(value: string): string {
    return new Intl.DateTimeFormat('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));
}

function EntryIcon({ name }: { name: string }) {
    switch (name) {
        case 'receipt':
            return <Receipt className="size-3.5" aria-hidden="true" />;
        case 'check':
            return <Check className="size-3.5" aria-hidden="true" />;
        case 'x':
            return <X className="size-3.5" aria-hidden="true" />;
        case 'file-text':
            return <FileText className="size-3.5" aria-hidden="true" />;
        case 'package-plus':
            return <PackagePlus className="size-3.5" aria-hidden="true" />;
        case 'package-check':
            return <PackageCheck className="size-3.5" aria-hidden="true" />;
        case 'rotate-ccw':
            return <RotateCcw className="size-3.5" aria-hidden="true" />;
        case 'wallet':
            return <Wallet className="size-3.5" aria-hidden="true" />;
        default:
            return <Package className="size-3.5" aria-hidden="true" />;
    }
}

export default function AdminJurusanActivityLog({
    upJurusanName,
    filters,
    counts,
    entries,
}: Props) {
    const grouped = useMemo(() => {
        const result: Array<{ label: string; items: ActivityLogEntry[] }> = [];

        for (const entry of entries) {
            const label = dayGroupLabel(entry.occurred_at);
            const existing = result.find((g) => g.label === label);

            if (existing) {
                existing.items.push(entry);
            } else {
                result.push({ label, items: [entry] });
            }
        }

        return result;
    }, [entries]);

    const applyFilters = (next: Partial<Props['filters']>) => {
        router.get(
            '/admin-jurusan/activity-log',
            {
                category: next.category ?? filters.category,
                range: next.range ?? filters.range,
            },
            { preserveState: true },
        );
    };

    const [exportOpen, setExportOpen] = useState(false);

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <Head title="Log Aktivitas" />

            <ExportDialog
                open={exportOpen}
                onOpenChange={setExportOpen}
                title="Ekspor log aktivitas"
                description="Jejak audit untuk jurusan atau sekolah"
                sections={EXPORT_SECTIONS}
                submitLabel="Ekspor aktivitas"
                onExport={(values) =>
                    downloadFile(
                        exportActivityLog.url({
                            query: {
                                range: values.range[0],
                                categories: values.categories,
                                format: values.format[0],
                            },
                        }),
                    )
                }
            />

            <WorkspaceHeader
                title="Log Aktivitas"
                description={`Seluruh catatan operasional di ${upJurusanName ?? 'UP Jurusan'} — tersimpan untuk audit`}
                actions={
                    <button
                        type="button"
                        onClick={() => setExportOpen(true)}
                        className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-canvas"
                    >
                        <Download className="size-[15px]" aria-hidden="true" />
                        Ekspor
                    </button>
                }
            />

            {/* Toolbar: Category Tabs + Range Select (matches Dept Activity Log in SmeCart.pen) */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap gap-1 rounded-[24px] bg-white p-1 sm:rounded-full">
                    {CATEGORY_TABS.map((tab) => {
                        const active = filters.category === tab.key;
                        const count = counts[tab.key];

                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() =>
                                    applyFilters({ category: tab.key })
                                }
                                className={cn(
                                    'rounded-full px-3.5 py-2 text-xs font-bold transition-colors',
                                    active
                                        ? 'bg-ink text-white'
                                        : 'text-subtle hover:text-ink',
                                )}
                            >
                                {tab.label}
                                {count > 0 && tab.key !== 'all'
                                    ? ` · ${count}`
                                    : ''}
                            </button>
                        );
                    })}
                </div>

                <select
                    value={filters.range}
                    onChange={(e) =>
                        applyFilters({
                            range: e.target.value as Props['filters']['range'],
                        })
                    }
                    aria-label="Rentang waktu log"
                    className="h-11 rounded-full bg-white px-4 text-[13px] font-bold text-ink outline-none focus:ring-2 focus:ring-brand"
                >
                    {RANGE_OPTIONS.map((opt) => (
                        <option key={opt.key} value={opt.key}>
                            {opt.label}
                        </option>
                    ))}
                </select>
            </div>

            {/* Log Card */}
            <section className="flex min-w-0 flex-col gap-3 rounded-[32px] bg-white p-6">
                {grouped.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-12 text-center">
                        <span className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                            <History className="size-5" aria-hidden="true" />
                        </span>
                        <p className="mt-3 text-sm font-bold text-ink">
                            Belum ada aktivitas tercatat
                        </p>
                        <p className="mt-1 text-xs text-subtle">
                            Aktivitas penjualan POS, titipan, stok, dan laporan
                            harian akan muncul di sini secara otomatis.
                        </p>
                    </div>
                ) : (
                    grouped.map((group) => (
                        <div key={group.label} className="flex flex-col gap-2">
                            <p className="px-1 pt-1 text-[11px] font-bold text-subtle">
                                {group.label}
                            </p>
                            {group.items.map((entry) => (
                                <div
                                    key={entry.id}
                                    className="flex flex-wrap items-center gap-3 rounded-[20px] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px] sm:flex-nowrap sm:rounded-full"
                                >
                                    <span className="w-[50px] shrink-0 font-semibold text-subtle tabular-nums">
                                        {formatTime(entry.occurred_at)}
                                    </span>
                                    <span
                                        className={cn(
                                            'grid size-[30px] shrink-0 place-items-center rounded-full',
                                            entry.tone === 'ink'
                                                ? 'bg-ink text-white'
                                                : entry.tone === 'amber'
                                                  ? 'bg-[#FEF3C7] text-[#92400E]'
                                                  : 'bg-brand-soft text-brand',
                                        )}
                                    >
                                        <EntryIcon name={entry.icon} />
                                    </span>
                                    <span className="min-w-0 flex-1 font-semibold text-ink">
                                        {entry.message}
                                    </span>
                                    <span className="w-20 shrink-0 font-medium text-subtle">
                                        {entry.actor_label}
                                    </span>
                                    <span className="w-[96px] shrink-0">
                                        <span className="inline-flex rounded-full bg-[#F1F5F9] px-2.5 py-1 text-[11px] font-bold text-ink">
                                            {entry.category_label}
                                        </span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    ))
                )}
            </section>
        </WorkspacePage>
    );
}

AdminJurusanActivityLog.layout = {
    breadcrumbs: [
        { title: 'Log Aktivitas', href: '/admin-jurusan/activity-log' },
    ],
};
