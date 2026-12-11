import { Link } from '@inertiajs/react';
import { Calendar } from 'lucide-react';
import type { ReactNode } from 'react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { PaginationLinkItem } from '@/components/workspace';
import { PERIOD_LABELS } from '@/lib/student-activity';
import type { Period } from '@/lib/student-activity';
import { cn } from '@/lib/utils';

/** `short` is what the closed dropdown says. */
type Option = { value: string; label: string; short?: string };

export function PillSelect({
    label,
    value,
    options,
    onChange,
    icon,
    className,
}: {
    label: string;
    value: string;
    options: Option[];
    onChange: (value: string) => void;
    icon?: ReactNode;
    className?: string;
}) {
    const chosen = options.find((option) => option.value === value);

    return (
        <Select value={value} onValueChange={onChange}>
            <SelectTrigger
                aria-label={label}
                size="sm"
                className={cn(
                    'rounded-full border-line bg-white px-3.5 text-[13px] font-semibold sm:data-[size=sm]:h-9',
                    className,
                )}
            >
                {icon}
                {/* Spelled out: Radix can not show it on the server. */}
                <SelectValue>{chosen?.short ?? chosen?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="end">
                {options.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                        {option.label}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

export function PeriodSelect({
    value,
    onChange,
}: {
    value: Period;
    onChange: (value: Period) => void;
}) {
    return (
        <PillSelect
            label="Periode"
            value={value}
            options={Object.entries(PERIOD_LABELS).map(([key, label]) => ({
                value: key,
                label,
            }))}
            onChange={(next) => onChange(next as Period)}
            icon={<Calendar className="text-ink" aria-hidden="true" />}
            className="gap-2 border-transparent px-[18px] font-bold data-[size=sm]:h-11 sm:data-[size=sm]:h-11"
        />
    );
}

export type Page<T> = {
    data: T[];
    links: PaginationLinkItem[];
    last_page: number;
    from: number | null;
    to: number | null;
    total: number;
};

export function ActivityPager({
    page,
    label,
    note,
}: {
    page: Page<unknown>;
    label: string;
    note?: string;
}) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 pt-2">
            <p className="text-xs font-medium text-subtle tabular-nums">
                {[
                    page.total > 0 &&
                        `Menampilkan ${page.from}–${page.to} dari ${page.total.toLocaleString('id-ID')} ${label}`,
                    note,
                ]
                    .filter(Boolean)
                    .join(' · ')}
            </p>
            {page.last_page > 1 && (
                <nav
                    aria-label="Navigasi halaman"
                    className="flex flex-wrap items-center gap-1.5"
                >
                    {page.links.slice(1, -1).map((link, index) => {
                        const className = cn(
                            'grid size-8 place-items-center rounded-full text-xs font-bold tabular-nums focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                            link.active
                                ? 'bg-ink text-white'
                                : 'bg-canvas text-ink',
                        );

                        return link.url && !link.active ? (
                            <Link
                                key={link.label}
                                href={link.url}
                                preserveScroll
                                preserveState
                                aria-label={`Halaman ${link.label}`}
                                className={cn(className, 'hover:bg-line')}
                            >
                                {link.label}
                            </Link>
                        ) : (
                            <span
                                key={`${link.label}-${index}`}
                                aria-current={link.active ? 'page' : undefined}
                                className={className}
                            >
                                {link.active ? link.label : '…'}
                            </span>
                        );
                    })}
                </nav>
            )}
        </div>
    );
}
