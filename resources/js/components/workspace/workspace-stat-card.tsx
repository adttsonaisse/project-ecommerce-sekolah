import type { InertiaLinkProps } from '@inertiajs/react';
import { Link } from '@inertiajs/react';
import { ArrowUpRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { isValidElement } from 'react';
import { cn } from '@/lib/utils';

export type StatTone = 'default' | 'primary' | 'success' | 'warning' | 'danger';

const iconToneClasses: Record<StatTone, string> = {
    default: 'bg-canvas text-ink',
    primary: 'bg-brand-soft text-brand',
    success: 'bg-[#DCFCE7] text-[#166534]',
    warning: 'bg-[#FEF3C7] text-[#92400E]',
    danger: 'bg-[#FEE2E2] text-[#B91C1C]',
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
    /** Brand-filled card for the headline metric of a row. */
    highlight?: boolean;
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
    highlight = false,
    className,
}: WorkspaceStatCardProps) {
    const content = (
        <div
            className={cn(
                'flex h-full items-center gap-3 rounded-[28px] p-4 pr-5 transition-colors duration-200',
                highlight ? 'bg-brand text-white' : 'bg-white',
                href &&
                    (highlight
                        ? 'group hover:bg-brand-strong'
                        : 'group hover:bg-white/70'),
                className,
            )}
        >
            {icon && (
                <span
                    className={cn(
                        'flex size-11 shrink-0 items-center justify-center rounded-full',
                        highlight
                            ? 'bg-white/15 text-white'
                            : iconToneClasses[tone],
                    )}
                >
                    {renderStatIcon(icon)}
                </span>
            )}

            <div className="min-w-0 flex-1">
                <p
                    className={cn(
                        'truncate text-xs font-semibold',
                        highlight ? 'text-brand-soft' : 'text-subtle',
                    )}
                >
                    {label}
                </p>
                <p
                    className={cn(
                        'text-xl leading-tight font-extrabold tabular-nums',
                        highlight ? 'text-white' : 'text-ink',
                    )}
                >
                    {value}
                </p>
                {hint && (
                    <p
                        className={cn(
                            'mt-0.5 line-clamp-2 text-xs font-medium',
                            highlight ? 'text-white/75' : 'text-subtle',
                        )}
                    >
                        {hint}
                    </p>
                )}
            </div>

            {href && (
                <ArrowUpRight
                    className={cn(
                        'size-4 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
                        highlight ? 'text-white' : 'text-brand',
                    )}
                    aria-hidden="true"
                />
            )}
        </div>
    );

    if (href) {
        return (
            <Link
                href={href}
                className="block rounded-[28px] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
                {content}
            </Link>
        );
    }

    return content;
}
