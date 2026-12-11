import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function ActivityKpi({
    label,
    value,
    hint,
    action,
    highlight = false,
}: {
    label: string;
    value: string;
    hint: string;
    action?: ReactNode;
    highlight?: boolean;
}) {
    return (
        <div
            className={cn(
                'flex min-w-0 flex-col gap-1 rounded-[28px] px-5 py-4',
                highlight ? 'bg-brand text-white' : 'bg-white text-ink',
            )}
        >
            <p
                className={cn(
                    'text-xs font-medium',
                    highlight ? 'text-brand-soft' : 'text-subtle',
                )}
            >
                {label}
            </p>
            <p className="text-xl leading-[30px] font-extrabold tabular-nums sm:text-2xl sm:leading-[30px]">
                {value}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-x-2">
                <p
                    className={cn(
                        'text-xs font-semibold tabular-nums',
                        highlight ? 'text-brand-soft' : 'text-subtle',
                    )}
                >
                    {hint}
                </p>
                {action}
            </div>
        </div>
    );
}
