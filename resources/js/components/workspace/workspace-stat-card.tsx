import type { InertiaLinkProps } from '@inertiajs/react';
import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { isValidElement } from 'react';
import { cn } from '@/lib/utils';

export type StatTone = 'default' | 'primary' | 'success' | 'warning' | 'danger';

const iconToneClasses: Record<StatTone, string> = {
    default: 'bg-white text-[#1d1d1f]',
    primary: 'bg-[#0071e3]/10 text-[#0071e3]',
    success: 'bg-[#34c759]/15 text-[#1b7432]',
    warning: 'bg-[#ff9500]/15 text-[#9a5500]',
    danger: 'bg-[#ff3b30]/12 text-[#c92a22]',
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
                'flex h-full flex-col justify-between gap-3 rounded-[8px] border-0 bg-[#f5f5f7] p-5 transition-[background-color,box-shadow] duration-200',
                href &&
                    'group hover:shadow-[3px_5px_30px_rgba(0,0,0,0.12)] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none',
                className,
            )}
        >
            <div className="flex items-start justify-between gap-3">
                <p className="text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                    {label}
                </p>
                {icon && (
                    <span
                        className={cn(
                            'flex size-9 shrink-0 items-center justify-center rounded-[8px]',
                            iconToneClasses[tone],
                        )}
                    >
                        {renderStatIcon(icon)}
                    </span>
                )}
            </div>

            <div className="space-y-1">
                <p className="font-heading text-2xl font-semibold tracking-[-0.025em] text-[#1d1d1f] tabular-nums">
                    {value}
                </p>
                {hint && (
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6e6e73]">
                        <span className="line-clamp-2">{hint}</span>
                        {href && (
                            <ArrowUpRight
                                className="size-3.5 shrink-0 text-[#0071e3] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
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
                className="block rounded-[8px] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
            >
                {content}
            </Link>
        );
    }

    return content;
}
