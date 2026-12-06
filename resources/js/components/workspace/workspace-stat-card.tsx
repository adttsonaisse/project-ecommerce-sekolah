import type { InertiaLinkProps } from '@inertiajs/react';
import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { isValidElement } from 'react';
import { cn } from '@/lib/utils';

export type StatTone = 'default' | 'primary' | 'success' | 'warning' | 'danger';

const iconToneClasses: Record<StatTone, string> = {
    default: 'bg-slate-100 text-slate-700',
    primary: 'bg-[#EDF4FC] text-[#004999]',
    success: 'bg-[#DCFCE7] text-[#166534]',
    warning: 'bg-[#FEF3C7] text-[#92400E]',
    danger: 'bg-[#FEE2E2] text-[#991B1B]',
};

const gridColumnsMap = {
    2: 'grid gap-4 sm:grid-cols-2',
    3: 'grid gap-4 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4',
} as const;

export function WorkspaceStatGrid({
    columns = 4,
    children,
    className,
}: {
    columns?: 2 | 3 | 4;
    children: ReactNode;
    className?: string;
}) {
    return (
        <section
            aria-label="Ringkasan metrik"
            className={cn(gridColumnsMap[columns], className)}
        >
            {children}
        </section>
    );
}

type WorkspaceStatCardProps = {
    label: string;
    value: string | number;
    hint?: string;
    icon?: LucideIcon | ReactNode;
    tone?: StatTone;
    href?: NonNullable<InertiaLinkProps['href']>;
    className?: string;
};

function renderStatIcon(icon: LucideIcon | ReactNode) {
    if (isValidElement(icon)) {
        return icon;
    }

    if (
        typeof icon === 'function' ||
        (typeof icon === 'object' && icon !== null && '$$typeof' in icon)
    ) {
        const IconComponent = icon as LucideIcon;

        return <IconComponent className="size-4.5" aria-hidden="true" />;
    }

    return icon;
}

export function WorkspaceStatCard({
    label,
    value,
    hint,
    icon,
    tone = 'default',
    href,
    className,
}: WorkspaceStatCardProps) {
    const content = (
        <div
            className={cn(
                'flex h-full flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 transition-colors',
                href &&
                    'group hover:border-[#0059B8]/50 hover:bg-[#EDF4FC]/20 focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none',
                className,
            )}
        >
            <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    {label}
                </p>
                {icon && (
                    <span
                        className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-[10px]',
                            iconToneClasses[tone],
                        )}
                    >
                        {renderStatIcon(icon)}
                    </span>
                )}
            </div>

            <div className="space-y-1">
                <p className="font-heading text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {value}
                </p>
                {hint && (
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                        <span className="line-clamp-2">{hint}</span>
                        {href && (
                            <ArrowUpRight
                                className="size-3.5 shrink-0 text-[#0059B8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                                aria-hidden="true"
                            />
                        )}
                    </div>
                )}
            </div>
        </div>
    );

    if (href) {
        return (
            <Link
                href={href}
                className="block rounded-xl focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none"
            >
                {content}
            </Link>
        );
    }

    return content;
}
