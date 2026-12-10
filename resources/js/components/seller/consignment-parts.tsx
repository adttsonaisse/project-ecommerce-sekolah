import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export const rupiah = (value: number) => `Rp ${value.toLocaleString('id-ID')}`;

export function shortRupiah(value: number): string {
    if (value >= 1_000_000) {
        return `Rp ${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} jt`;
    }

    if (value >= 1_000) {
        return `Rp ${(value / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} rb`;
    }

    return rupiah(value);
}

export function Kpi({
    icon: Icon,
    label,
    value,
    highlight = false,
}: {
    icon: LucideIcon;
    label: string;
    value: string;
    highlight?: boolean;
}) {
    return (
        <div
            className={cn(
                'flex min-w-0 items-center gap-2.5 rounded-full py-2.5 pr-4 pl-2.5 sm:gap-3 sm:py-3.5 sm:pr-[22px] sm:pl-3.5',
                highlight ? 'bg-brand text-white' : 'bg-white text-ink',
            )}
        >
            <span
                className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-full',
                    highlight ? 'bg-white/15 text-white' : 'bg-canvas text-ink',
                )}
            >
                <Icon className="size-[18px]" aria-hidden="true" />
            </span>
            <span className="min-w-0">
                <span
                    className={cn(
                        'block truncate text-xs font-semibold',
                        highlight ? 'text-brand-soft' : 'text-subtle',
                    )}
                >
                    {label}
                </span>
                <span className="block truncate text-[15px] font-extrabold tabular-nums sm:text-lg">
                    {value}
                </span>
            </span>
        </div>
    );
}
