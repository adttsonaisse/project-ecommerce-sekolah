import { cn } from '@/lib/utils';

/** Purchases and sales as one bar, `max` transactions long at full width. */
export function ActivityBar({
    buys,
    sells,
    max,
    className,
}: {
    buys: number;
    sells: number;
    max: number;
    className?: string;
}) {
    const total = buys + sells;

    return (
        <span aria-hidden="true" className={cn('block h-3', className)}>
            <span
                className="flex h-full gap-0.5 overflow-hidden rounded-[6px]"
                style={{ width: `${max > 0 ? (total / max) * 100 : 0}%` }}
            >
                {buys > 0 && (
                    <span className="bg-brand" style={{ flex: buys }} />
                )}
                {sells > 0 && (
                    <span className="bg-[#A5B4FC]" style={{ flex: sells }} />
                )}
            </span>
        </span>
    );
}

export function ActivityLegend() {
    return (
        <div className="flex items-center gap-4 text-xs font-semibold text-subtle">
            <span className="flex items-center gap-1.5">
                <span
                    className="size-2.5 rounded-full bg-brand"
                    aria-hidden="true"
                />
                Pembelian
            </span>
            <span className="flex items-center gap-1.5">
                <span
                    className="size-2.5 rounded-full bg-[#A5B4FC]"
                    aria-hidden="true"
                />
                Penjualan
            </span>
        </div>
    );
}
