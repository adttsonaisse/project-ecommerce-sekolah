import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { NavItem } from '@/types';

export type MenuRow = {
    key: string;
    label: string;
    description: string;
    href?: NavItem['href'];
    icon: LucideIcon;
    onClick?: () => void;
    tone?: 'default' | 'danger';
};

export function MenuGroup({
    title,
    items,
}: {
    title: string;
    items: MenuRow[];
}) {
    return (
        <section
            aria-label={title}
            className="overflow-hidden rounded-[12px] border-0 bg-canvas"
        >
            <h2 className="border-b border-line/50 px-4 py-3 text-[11px] font-semibold tracking-[0.04em] text-subtle uppercase">
                {title}
            </h2>
            <div className="divide-y divide-line/40">
                {items.map((item) => {
                    const Icon = item.icon;
                    const isDanger = item.tone === 'danger';
                    const cls =
                        'flex min-h-14 w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-line/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset focus-visible:outline-none';
                    const inner = (
                        <>
                            <span
                                className={
                                    isDanger
                                        ? 'flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-danger/12 text-[#B91C1C]'
                                        : 'flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-white text-ink'
                                }
                            >
                                <Icon className="size-4.5" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span
                                    className={
                                        isDanger
                                            ? 'block truncate text-sm font-semibold text-[#B91C1C]'
                                            : 'block truncate text-sm font-semibold text-ink'
                                    }
                                >
                                    {item.label}
                                </span>
                                <span className="block truncate text-xs text-subtle">
                                    {item.description}
                                </span>
                            </span>
                            <ChevronRight
                                className="size-4 shrink-0 text-subtle"
                                aria-hidden="true"
                            />
                        </>
                    );

                    if (!item.href) {
                        return (
                            <button
                                key={item.key}
                                type="button"
                                onClick={item.onClick}
                                className={cls}
                            >
                                {inner}
                            </button>
                        );
                    }

                    return (
                        <Link
                            key={item.key}
                            href={item.href}
                            onClick={
                                item.onClick
                                    ? (e) => {
                                          e.preventDefault();
                                          item.onClick?.();
                                      }
                                    : undefined
                            }
                            className={cls}
                        >
                            {inner}
                        </Link>
                    );
                })}
            </div>
        </section>
    );
}
