import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Download, Eye, History } from 'lucide-react';
import { useState } from 'react';
import { rupiah } from '@/components/seller/consignment-parts';
import {
    ActivityPager,
    PeriodSelect,
} from '@/components/student-activity/activity-controls';
import type { Page } from '@/components/student-activity/activity-controls';
import { ActivityKpi } from '@/components/student-activity/activity-kpi';
import { ExportActivity } from '@/components/student-activity/export-activity';
import { MonthlyChart } from '@/components/student-activity/monthly-chart';
import { TransactionDialog } from '@/components/student-activity/transaction-dialog';
import { Button } from '@/components/ui/button';
import {
    WorkspaceEmptyState,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import {
    CHANNEL_LABELS,
    PERIOD_LABELS,
    count,
    formatActivityDate,
    studentActivityUrl,
} from '@/lib/student-activity';
import type { Period, StudentRow, Transaction } from '@/lib/student-activity';
import { cn } from '@/lib/utils';

type Kind = 'all' | Transaction['kind'];

type Props = {
    isAdmin: boolean;
    student: StudentRow & { department_name: string | null };
    period: Period;
    kind: Kind;
    timeline: { label: string; buys: number; sells: number }[];
    /** Transaction counts, such as "buy-online". */
    channels: Record<string, number>;
    transactions: Page<Transaction>;
};

const KIND_LABELS: Record<Kind, string> = {
    all: 'Semua',
    buy: 'Pembelian',
    sell: 'Penjualan',
};

const CHANNELS_OF: Record<Transaction['kind'], Transaction['channel'][]> = {
    buy: ['online', 'pos'],
    sell: ['online', 'pos', 'consigned'],
};

const CHART_TITLE: Record<Period, string> = {
    month: 'Transaksi per minggu',
    semester: 'Transaksi per bulan',
    year: 'Transaksi per bulan',
    all: 'Transaksi 12 bulan terakhir',
};

export default function StudentActivityShow({
    isAdmin,
    student,
    period,
    kind,
    timeline,
    channels,
    transactions,
}: Props) {
    const [exportOpen, setExportOpen] = useState(false);
    const [shown, setShown] = useState<Transaction>();
    const [detailOpen, setDetailOpen] = useState(false);
    const baseUrl = studentActivityUrl(isAdmin);
    const url = `${baseUrl}/${student.user_id}`;

    const visit = (next: { period?: Period; kind?: Kind }) =>
        router.get(
            url,
            { period, kind, ...next },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    const showDetail = (transaction: Transaction) => {
        setShown(transaction);
        setDetailOpen(true);
    };

    return (
        <WorkspacePage className="space-y-4">
            <Head title={`Aktivitas ${student.name}`} />

            <div className="flex items-start gap-3 sm:items-center">
                <Link
                    href={`${baseUrl}?period=${period}`}
                    aria-label="Kembali ke aktivitas siswa"
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <ArrowLeft className="size-[18px]" aria-hidden="true" />
                </Link>
                <WorkspaceHeader
                    className="min-w-0 flex-1"
                    title={student.name}
                    description={[
                        student.class ?? 'Belum punya kelas',
                        student.department &&
                            `${student.department_name} (${student.department})`,
                        student.identity_number &&
                            `NIS ${student.identity_number}`,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                    actions={
                        <>
                            <PeriodSelect
                                value={period}
                                onChange={(next) => visit({ period: next })}
                            />
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setExportOpen(true)}
                            >
                                <Download
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Ekspor
                            </Button>
                        </>
                    }
                />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <ActivityKpi
                    highlight
                    label="Semua transaksi"
                    value={count(student.total)}
                    hint={
                        student.last_at
                            ? `Terakhir ${formatActivityDate(student.last_at).replace('Hari', 'hari')}`
                            : 'Belum ada transaksi'
                    }
                />
                <ActivityKpi
                    label="Beli"
                    value={`${count(student.buys)}×`}
                    hint={`${rupiah(student.spent)} dibelanjakan`}
                />
                <ActivityKpi
                    label="Jual"
                    value={`${count(student.sells)}×`}
                    hint={`${rupiah(student.sold)} hasil jual`}
                />
                <ActivityKpi
                    label="Ulasan ditulis"
                    value={count(student.reviews)}
                    hint={`dari ${count(student.buys)} pembelian`}
                />
            </div>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                <MonthlyChart title={CHART_TITLE[period]} points={timeline} />
                <section className="flex flex-col gap-3.5 rounded-[32px] bg-white p-5 sm:p-6">
                    <h2 className="text-base font-bold text-ink">
                        Transaksi lewat mana
                    </h2>
                    {(['buy', 'sell'] as const).map((group) => (
                        <div key={group} className="flex flex-col gap-2">
                            <h3 className="text-xs font-bold text-subtle">
                                {group === 'buy' ? 'Beli' : 'Jual'}
                            </h3>
                            <dl className="flex flex-col gap-2 text-[13px] text-ink">
                                {CHANNELS_OF[group].map((channel) => (
                                    <div
                                        key={channel}
                                        className="flex justify-between gap-3"
                                    >
                                        <dt className="font-medium">
                                            {CHANNEL_LABELS[channel]}
                                        </dt>
                                        <dd className="font-bold tabular-nums">
                                            {count(
                                                channels[
                                                    `${group}-${channel}`
                                                ] ?? 0,
                                            )}
                                            ×
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    ))}
                </section>
            </div>

            <section className="flex flex-col gap-2 rounded-[32px] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pl-1">
                    <h2 className="text-base font-bold text-ink">
                        Riwayat transaksi
                    </h2>
                    <div className="flex gap-2" role="group" aria-label="Jenis">
                        {(Object.keys(KIND_LABELS) as Kind[]).map((value) => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={kind === value}
                                onClick={() => visit({ kind: value })}
                                className={cn(
                                    'h-[34px] rounded-full px-4 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                    kind === value
                                        ? 'bg-ink text-white'
                                        : 'bg-canvas text-subtle hover:bg-line',
                                )}
                            >
                                {KIND_LABELS[value]}
                            </button>
                        ))}
                    </div>
                </div>

                {transactions.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={History}
                        title="Belum ada transaksi"
                        description={`Tidak ada ${kind === 'all' ? 'transaksi' : KIND_LABELS[kind].toLowerCase()} di periode ${PERIOD_LABELS[period].toLowerCase()}.`}
                    />
                ) : (
                    <TransactionTable
                        transactions={transactions.data}
                        onShow={showDetail}
                    />
                )}

                <ActivityPager page={transactions} label="transaksi" />
            </section>

            <TransactionDialog
                transaction={shown}
                canOpenOrder={isAdmin}
                open={detailOpen}
                onOpenChange={setDetailOpen}
            />
            <ExportActivity
                open={exportOpen}
                onOpenChange={setExportOpen}
                title="Ekspor transaksi"
                description={`${student.name} · ${PERIOD_LABELS[period].toLowerCase()}`}
                url={`${url}/export`}
                query={{ period }}
            />
        </WorkspacePage>
    );
}

function KindPill({ kind }: { kind: Transaction['kind'] }) {
    return (
        <span
            className={cn(
                'inline-flex rounded-full px-2.5 py-[5px] text-[11px] leading-[14px] font-bold',
                kind === 'sell'
                    ? 'bg-[#DCFCE7] text-[#166534]'
                    : 'bg-brand-soft text-brand',
            )}
        >
            {kind === 'sell' ? 'Jual' : 'Beli'}
        </span>
    );
}

function TransactionTable({
    transactions,
    onShow,
}: {
    transactions: Transaction[];
    onShow: (transaction: Transaction) => void;
}) {
    return (
        <>
            <ul className="divide-y divide-line md:hidden">
                {transactions.map((transaction) => (
                    <li key={transaction.id}>
                        <button
                            type="button"
                            onClick={() => onShow(transaction)}
                            className="flex w-full items-center gap-3 rounded-[14px] py-3 text-left focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <KindPill kind={transaction.kind} />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-bold text-ink">
                                    {transaction.code}
                                </span>
                                <span className="block text-xs font-medium text-subtle">
                                    {CHANNEL_LABELS[transaction.channel]} ·{' '}
                                    {count(transaction.quantity)} barang
                                </span>
                            </span>
                            <span className="shrink-0 text-right">
                                <span className="block text-[13px] font-bold text-ink tabular-nums">
                                    {rupiah(transaction.amount)}
                                </span>
                                <span className="block text-xs font-medium text-subtle tabular-nums">
                                    {formatActivityDate(transaction.at)}
                                </span>
                            </span>
                        </button>
                    </li>
                ))}
            </ul>

            <table className="hidden w-full text-[13px] md:table">
                <thead>
                    <tr className="h-[34px] text-left text-[11px] font-bold text-subtle uppercase [&_th]:bg-canvas [&_th]:px-1.5 [&_th]:whitespace-nowrap">
                        <th className="w-[122px] rounded-l-full !pl-3.5">
                            Jenis
                        </th>
                        <th>Transaksi</th>
                        <th>Lewat</th>
                        <th className="text-right">Barang</th>
                        <th className="text-right">Nilai</th>
                        <th className="text-right">Waktu</th>
                        <th className="w-[58px] rounded-r-full !pr-3.5">
                            <span className="sr-only">Aksi</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {transactions.map((transaction) => (
                        <tr
                            key={transaction.id}
                            className="h-[66px] border-b border-line [&_td]:px-1.5"
                        >
                            <td className="!pl-3.5">
                                <KindPill kind={transaction.kind} />
                            </td>
                            <td className="font-bold break-all text-ink">
                                {transaction.code}
                            </td>
                            <td className="font-medium text-subtle">
                                {CHANNEL_LABELS[transaction.channel]}
                            </td>
                            <td className="text-right font-medium text-ink tabular-nums">
                                {count(transaction.quantity)}
                            </td>
                            <td className="text-right font-bold whitespace-nowrap text-ink tabular-nums">
                                {rupiah(transaction.amount)}
                            </td>
                            <td className="text-right font-medium whitespace-nowrap text-subtle tabular-nums">
                                {formatActivityDate(transaction.at)}
                            </td>
                            <td className="!pr-3.5">
                                <button
                                    type="button"
                                    onClick={() => onShow(transaction)}
                                    aria-label={`Lihat isi ${transaction.code}`}
                                    className="ml-auto grid size-8 place-items-center rounded-full bg-canvas text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    <Eye
                                        className="size-[15px]"
                                        aria-hidden="true"
                                    />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    );
}
