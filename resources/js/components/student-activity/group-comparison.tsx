import {
    ActivityBar,
    ActivityLegend,
} from '@/components/student-activity/activity-bar';
import type { ActivityGroup } from '@/lib/student-activity';
import { count, percent } from '@/lib/student-activity';
import { cn } from '@/lib/utils';

type Props = {
    groups: ActivityGroup[];
    selectedId: number | null;
    onSelect: (id: number | null) => void;
};

const ROMAN: Record<number, string> = { 10: 'X', 11: 'XI', 12: 'XII' };

const busiest = (groups: ActivityGroup[]) =>
    Math.max(0, ...groups.map((group) => group.buys + group.sells));

function Header({ title }: { title: string }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-baseline gap-x-2.5">
                <h2 className="text-base font-bold text-ink">{title}</h2>
                <p className="text-xs font-medium text-subtle">
                    Pilih satu untuk menyaring daftar
                </p>
            </div>
            <ActivityLegend />
        </div>
    );
}

const rowClass = (selected: boolean) =>
    cn(
        'rounded-[14px] text-left transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none enabled:hover:bg-canvas',
        selected && 'bg-brand-soft enabled:hover:bg-brand-soft',
    );

/** The general admin's overview: one row per department. */
export function DepartmentComparison({ groups, selectedId, onSelect }: Props) {
    const max = busiest(groups);

    return (
        <section className="flex flex-col gap-2 rounded-[32px] bg-white px-5 pt-5 pb-4 sm:px-6">
            <Header title="Transaksi per jurusan" />
            <ul className="-mx-3 flex flex-col gap-1">
                {groups.map((group) => {
                    const selected =
                        group.id !== null && group.id === selectedId;

                    return (
                        <li key={group.id ?? 'none'}>
                            <button
                                type="button"
                                disabled={group.id === null}
                                aria-pressed={selected}
                                onClick={() =>
                                    onSelect(selected ? null : group.id)
                                }
                                className={cn(
                                    rowClass(selected),
                                    'grid w-full grid-cols-[1fr_auto] items-center gap-x-3.5 gap-y-1.5 px-3 py-2 text-[13px] lg:min-h-[34px] lg:grid-cols-[80px_minmax(0,1fr)_100px_84px_144px] lg:py-1 xl:grid-cols-[80px_minmax(0,300px)_minmax(0,1fr)_100px_84px_144px]',
                                )}
                            >
                                <span className="font-extrabold text-ink">
                                    {group.code}
                                </span>
                                <span
                                    title={group.name}
                                    className="hidden truncate font-medium text-subtle xl:block"
                                >
                                    {group.name}
                                </span>
                                <ActivityBar
                                    buys={group.buys}
                                    sells={group.sells}
                                    max={max}
                                    className="order-last col-span-2 lg:order-none lg:col-span-1"
                                />
                                <span className="hidden text-right font-medium text-subtle tabular-nums lg:block">
                                    <b className="text-ink">
                                        {count(group.buys)}
                                    </b>{' '}
                                    beli
                                </span>
                                <span className="hidden text-right font-medium text-subtle tabular-nums lg:block">
                                    <b className="text-ink">
                                        {count(group.sells)}
                                    </b>{' '}
                                    jual
                                </span>
                                <span className="text-right text-xs font-medium text-subtle tabular-nums">
                                    <span className="lg:hidden">
                                        {count(group.buys)} beli ·{' '}
                                        {count(group.sells)} jual ·{' '}
                                    </span>
                                    <b className="text-[13px] text-ink">
                                        {percent(group.active, group.students)}%
                                    </b>{' '}
                                    aktif · {count(group.active)}/
                                    {count(group.students)}
                                </span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}

/** A department admin's overview: its classes, a column per grade. */
export function ClassComparison({ groups, selectedId, onSelect }: Props) {
    const max = busiest(groups);
    const grades = [...new Set(groups.map((group) => group.grade ?? 0))];

    return (
        <section className="flex flex-col gap-3.5 rounded-[32px] bg-white p-5 sm:px-6">
            <Header title="Transaksi per kelas" />
            <div className="grid gap-x-8 gap-y-5 lg:grid-cols-3">
                {grades.map((grade) => (
                    <div key={grade} className="flex min-w-0 flex-col gap-1">
                        <h3 className="text-xs font-bold text-subtle">
                            Kelas {ROMAN[grade] ?? grade}
                        </h3>
                        <ul className="-mx-2 flex flex-col">
                            {groups
                                .filter((group) => group.grade === grade)
                                .map((group) => {
                                    const selected = group.id === selectedId;

                                    return (
                                        <li key={group.id}>
                                            <button
                                                type="button"
                                                aria-pressed={selected}
                                                onClick={() =>
                                                    onSelect(
                                                        selected
                                                            ? null
                                                            : group.id,
                                                    )
                                                }
                                                className={cn(
                                                    rowClass(selected),
                                                    'flex w-full flex-col gap-[5px] px-2 py-[5px]',
                                                )}
                                            >
                                                <span className="flex items-center gap-1.5">
                                                    <span className="text-[13px] font-bold text-ink">
                                                        {group.name}
                                                    </span>
                                                    <span className="text-xs font-medium text-subtle tabular-nums">
                                                        {count(group.active)}/
                                                        {count(group.students)}{' '}
                                                        aktif
                                                    </span>
                                                    <span className="ml-auto text-xs font-semibold text-ink tabular-nums">
                                                        {count(group.buys)} beli
                                                        · {count(group.sells)}{' '}
                                                        jual
                                                    </span>
                                                </span>
                                                <ActivityBar
                                                    buys={group.buys}
                                                    sells={group.sells}
                                                    max={max}
                                                />
                                            </button>
                                        </li>
                                    );
                                })}
                        </ul>
                    </div>
                ))}
            </div>
        </section>
    );
}
