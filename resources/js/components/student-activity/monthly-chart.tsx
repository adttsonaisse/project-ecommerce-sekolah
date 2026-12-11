import { ActivityLegend } from '@/components/student-activity/activity-bar';

type Point = { label: string; buys: number; sells: number };

/** Taller than this and the numbers on top would not fit the card. */
const TALLEST = 112;

export function MonthlyChart({
    title,
    points,
}: {
    title: string;
    points: Point[];
}) {
    const max = Math.max(
        1,
        ...points.flatMap((point) => [point.buys, point.sells]),
    );

    return (
        <section className="flex min-h-[270px] min-w-0 flex-col gap-3.5 rounded-[32px] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-ink">{title}</h2>
                <ActivityLegend />
            </div>
            <ol className="flex flex-1 items-end gap-2 sm:gap-3">
                {points.map((point) => (
                    <li
                        key={point.label}
                        className="flex min-w-0 flex-1 flex-col items-center gap-2"
                    >
                        <span className="sr-only">
                            {point.label}: {point.buys} pembelian, {point.sells}{' '}
                            penjualan
                        </span>
                        <span
                            aria-hidden="true"
                            className="flex w-full max-w-[72px] items-end gap-0.5 sm:gap-1"
                        >
                            <Bar
                                value={point.buys}
                                max={max}
                                color="bg-brand"
                            />
                            <Bar
                                value={point.sells}
                                max={max}
                                color="bg-[#A5B4FC]"
                            />
                        </span>
                        <span
                            aria-hidden="true"
                            className="text-xs font-medium whitespace-nowrap text-subtle"
                        >
                            {point.label}
                        </span>
                    </li>
                ))}
            </ol>
        </section>
    );
}

function Bar({
    value,
    max,
    color,
}: {
    value: number;
    max: number;
    color: string;
}) {
    return (
        <span className="flex min-w-0 flex-1 flex-col items-center gap-1">
            {value > 0 && (
                <span className="text-[11px] leading-[14px] font-bold text-subtle tabular-nums">
                    {value}
                </span>
            )}
            <span
                className={`w-full rounded-t-[6px] rounded-b-[2px] ${color}`}
                style={{ height: Math.round((value / max) * TALLEST) }}
            />
        </span>
    );
}
