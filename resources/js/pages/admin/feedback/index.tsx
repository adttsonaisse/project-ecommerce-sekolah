import { Head, router } from '@inertiajs/react';
import {
    Camera,
    Download,
    MessageSquareHeart,
    Search,
    TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import {
    ActivityPager,
    PillSelect,
} from '@/components/student-activity/activity-controls';
import type { Page } from '@/components/student-activity/activity-controls';
import { ActivityKpi } from '@/components/student-activity/activity-kpi';
import { ExportActivity } from '@/components/student-activity/export-activity';
import { Button } from '@/components/ui/button';
import { ModalSwitch } from '@/components/ui/modal-kit';
import {
    WorkspaceEmptyState,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import { RATINGS } from '@/lib/feedback';
import { count, formatActivityDate, percent } from '@/lib/student-activity';
import { cn } from '@/lib/utils';
import {
    exportMethod,
    index as feedbackIndex,
    photo,
    prompts,
} from '@/routes/admin/feedback';

type Feedback = {
    id: number;
    /** Null for a bare rating. */
    type: 'suggestion' | 'criticism' | 'bug' | 'praise' | null;
    type_label: string;
    rating: number | null;
    message: string | null;
    has_photo: boolean;
    /** Null when sent without a name. */
    name: string | null;
    role: string;
    class: string | null;
    page: string | null;
    device: 'phone' | 'computer' | null;
    created_at: string;
};

type Props = {
    filters: { type: string; role: string; q: string };
    promptsEnabled: boolean;
    telegramConnected: boolean;
    summary: {
        total: number;
        bugs: number;
        suggestions: number;
        criticisms: number;
        /** How many gave 1, 2, 3, 4 and 5. */
        ratings: number[];
    };
    roles: {
        value: string;
        label: string;
        total: number;
        average: number | null;
    }[];
    feedback: Page<Feedback>;
};

const TYPE_OPTIONS = [
    { value: 'all', label: 'Semua jenis' },
    { value: 'suggestion', label: 'Saran' },
    { value: 'criticism', label: 'Kritik' },
    { value: 'bug', label: 'Ada yang error' },
    { value: 'praise', label: 'Pujian' },
    { value: 'rating', label: 'Penilaian saja' },
];

const TYPE_TONE: Record<string, string> = {
    suggestion: 'bg-brand-soft text-brand',
    criticism: 'bg-[#FEF3C7] text-[#92400E]',
    bug: 'bg-[#FEE2E2] text-[#991B1B]',
    praise: 'bg-[#DCFCE7] text-[#166534]',
};

const oneDecimal = (value: number) =>
    value.toLocaleString('id-ID', {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
    });

export default function AdminFeedbackIndex({
    filters,
    promptsEnabled,
    telegramConnected,
    summary,
    roles,
    feedback,
}: Props) {
    const [q, setQ] = useState(filters.q);
    const [exportOpen, setExportOpen] = useState(false);
    const rated = summary.ratings.reduce((sum, total) => sum + total, 0);
    const average =
        rated > 0
            ? summary.ratings.reduce(
                  (sum, total, index) => sum + total * (index + 1),
                  0,
              ) / rated
            : null;

    const apply = (next: Partial<Props['filters']>) =>
        router.get(
            feedbackIndex().url,
            Object.fromEntries(
                Object.entries({ ...filters, q, ...next }).filter(
                    ([, value]) => value !== '' && value !== 'all',
                ),
            ),
            { preserveState: true, preserveScroll: true, replace: true },
        );

    return (
        <WorkspacePage className="space-y-4">
            <Head title="Kritik & Saran" />

            <WorkspaceHeader
                title="Kritik & saran"
                description="Pendapat warga sekolah tentang aplikasi SmeCart"
                actions={
                    <>
                        <span className="inline-flex h-11 items-center gap-2.5 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink">
                            Popup otomatis
                            <ModalSwitch
                                label="Popup otomatis"
                                checked={promptsEnabled}
                                onChange={(enabled) =>
                                    router.put(
                                        prompts().url,
                                        { enabled },
                                        { preserveScroll: true },
                                    )
                                }
                            />
                        </span>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setExportOpen(true)}
                        >
                            <Download className="size-4" aria-hidden="true" />
                            Ekspor
                        </Button>
                    </>
                }
            />

            {!telegramConnected && (
                <p className="flex items-start gap-2.5 rounded-[20px] bg-[#FEF3C7] px-4 py-3 text-[13px] leading-5 font-semibold text-[#92400E]">
                    <TriangleAlert
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                    />
                    Telegram belum tersambung. Masukan tetap tersimpan di sini
                    dan dikirim ke Telegram setelah tersambung.
                </p>
            )}

            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <ActivityKpi
                    highlight
                    label="Semua masukan"
                    value={count(summary.total)}
                    hint="sejak fitur ini ada"
                />
                <ActivityKpi
                    label="Penilaian rata-rata"
                    value={
                        average === null ? '–' : `${oneDecimal(average)} dari 5`
                    }
                    hint={
                        rated > 0
                            ? `dari ${count(rated)} penilaian`
                            : 'Belum ada penilaian'
                    }
                />
                <ActivityKpi
                    label="Ada yang error"
                    value={count(summary.bugs)}
                    hint="laporan masalah"
                />
                <ActivityKpi
                    label="Saran dan kritik"
                    value={count(summary.suggestions + summary.criticisms)}
                    hint={`${count(summary.suggestions)} saran · ${count(summary.criticisms)} kritik`}
                />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <section className="flex flex-col gap-3 rounded-[32px] bg-white p-5 sm:p-6">
                    <h2 className="text-base font-bold text-ink">
                        Sebaran penilaian
                    </h2>
                    <ul className="flex flex-col gap-2.5">
                        {[...RATINGS]
                            .reverse()
                            .map(({ value, label, icon: Icon }) => {
                                const total = summary.ratings[value - 1];

                                return (
                                    <li
                                        key={value}
                                        className="grid grid-cols-[112px_minmax(0,1fr)_72px] items-center gap-3 text-[13px]"
                                    >
                                        <span className="flex items-center gap-2 font-semibold text-ink">
                                            <Icon
                                                className="size-[18px] text-subtle"
                                                aria-hidden="true"
                                            />
                                            {label}
                                        </span>
                                        <span
                                            aria-hidden="true"
                                            className="h-3 overflow-hidden rounded-[6px] bg-canvas"
                                        >
                                            <span
                                                className="block h-full rounded-[6px] bg-brand"
                                                style={{
                                                    width: `${percent(total, rated)}%`,
                                                }}
                                            />
                                        </span>
                                        <span className="text-right font-medium text-subtle tabular-nums">
                                            <b className="text-ink">
                                                {count(total)}
                                            </b>{' '}
                                            · {percent(total, rated)}%
                                        </span>
                                    </li>
                                );
                            })}
                    </ul>
                </section>

                <section className="flex flex-col gap-3 rounded-[32px] bg-white p-5 sm:p-6">
                    <h2 className="text-base font-bold text-ink">
                        Masukan per peran
                    </h2>
                    <dl className="flex flex-col text-[13px]">
                        {roles.map((role) => (
                            <div
                                key={role.value}
                                className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0"
                            >
                                <dt className="font-semibold text-ink">
                                    {role.label}
                                </dt>
                                <dd className="font-medium text-subtle tabular-nums">
                                    <b className="text-ink">
                                        {count(role.total)}
                                    </b>{' '}
                                    masukan
                                    {role.average !== null &&
                                        ` · nilai ${oneDecimal(role.average)}`}
                                </dd>
                            </div>
                        ))}
                    </dl>
                </section>
            </div>

            <section className="flex flex-col gap-2 rounded-[32px] bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-2">
                    <form
                        role="search"
                        onSubmit={(event) => {
                            event.preventDefault();
                            apply({});
                        }}
                        className="relative w-full min-w-0 sm:w-auto sm:min-w-56 sm:flex-1"
                    >
                        <Search
                            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle"
                            aria-hidden="true"
                        />
                        <input
                            type="search"
                            aria-label="Cari masukan"
                            value={q}
                            onChange={(event) => setQ(event.target.value)}
                            placeholder="Cari isi atau nama"
                            className="h-11 w-full rounded-full border border-transparent bg-canvas pr-4 pl-10 text-[13px] font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand sm:h-9"
                        />
                    </form>
                    <PillSelect
                        label="Jenis"
                        value={filters.type}
                        options={TYPE_OPTIONS}
                        onChange={(type) => apply({ type })}
                    />
                    <PillSelect
                        label="Peran"
                        value={filters.role}
                        options={[
                            { value: 'all', label: 'Semua peran' },
                            ...roles.map(({ value, label }) => ({
                                value,
                                label,
                            })),
                        ]}
                        onChange={(role) => apply({ role })}
                    />
                </div>

                {feedback.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={MessageSquareHeart}
                        title={
                            summary.total === 0
                                ? 'Belum ada masukan'
                                : 'Tidak ada masukan yang cocok'
                        }
                        description={
                            summary.total === 0
                                ? 'Masukan dari warga sekolah akan muncul di sini.'
                                : 'Ubah kata kunci atau filternya.'
                        }
                    />
                ) : (
                    <ul className="divide-y divide-line px-1">
                        {feedback.data.map((item) => (
                            <FeedbackRow key={item.id} item={item} />
                        ))}
                    </ul>
                )}

                <ActivityPager page={feedback} label="masukan" />
            </section>

            <ExportActivity
                open={exportOpen}
                onOpenChange={setExportOpen}
                title="Ekspor kritik & saran"
                description={`${count(feedback.total)} masukan, sesuai filter yang sedang dipakai`}
                url={exportMethod().url}
                query={filters}
            />
        </WorkspacePage>
    );
}

function FeedbackRow({ item }: { item: Feedback }) {
    const rating = RATINGS.find(({ value }) => value === item.rating);
    const Face = rating?.icon;

    return (
        <li className="flex flex-col gap-2 py-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span
                    className={cn(
                        'rounded-full px-2.5 py-[5px] text-[11px] leading-[14px] font-bold',
                        TYPE_TONE[item.type ?? ''] ?? 'bg-canvas text-subtle',
                    )}
                >
                    {item.type_label}
                </span>
                {rating && Face && (
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                        <Face className="size-4" aria-hidden="true" />
                        {rating.label} ({rating.value}/5)
                    </span>
                )}
                <time
                    dateTime={item.created_at}
                    className="text-xs font-medium text-subtle tabular-nums sm:ml-auto"
                >
                    {formatActivityDate(item.created_at)}
                </time>
            </div>
            {item.message && (
                <p className="max-w-[75ch] text-sm leading-6 font-medium break-words whitespace-pre-line text-ink">
                    {item.message}
                </p>
            )}
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-subtle">
                <span>
                    <b className="font-bold text-ink">
                        {item.name ?? 'Tanpa nama'}
                    </b>{' '}
                    ·{' '}
                    {[
                        item.role,
                        item.class,
                        item.device === 'phone' && 'lewat HP',
                        item.device === 'computer' && 'lewat komputer',
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </span>
                {item.has_photo && (
                    <a
                        href={photo(item.id).url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-brand hover:underline"
                    >
                        <Camera className="size-3.5" aria-hidden="true" />
                        Lihat tangkapan layar
                    </a>
                )}
            </p>
        </li>
    );
}
