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
            className="overflow-hidden rounded-[12px] border-0 bg-[#f5f5f7]"
        >
            <h2 className="border-b border-[#d2d2d7]/50 px-4 py-3 text-[11px] font-semibold tracking-[0.04em] text-[#6e6e73] uppercase">
                {title}
            </h2>
            <div className="divide-y divide-[#d2d2d7]/40">
                {items.map((item) => {
                    const Icon = item.icon;
                    const isDanger = item.tone === 'danger';
                    const cls =
                        'flex min-h-14 w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-[#e8e8ed]/70 focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:ring-inset focus-visible:outline-none';
                    const inner = (
                        <>
                            <span
                                className={
                                    isDanger
                                        ? 'flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-[#ff3b30]/12 text-[#c92a22]'
                                        : 'flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-white text-[#1d1d1f]'
                                }
                            >
                                <Icon className="size-4.5" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span
                                    className={
                                        isDanger
                                            ? 'block truncate text-sm font-semibold text-[#c92a22]'
                                            : 'block truncate text-sm font-semibold text-[#1d1d1f]'
                                    }
                                >
                                    {item.label}
                                </span>
                                <span className="block truncate text-xs text-[#6e6e73]">
                                    {item.description}
                                </span>
                            </span>
                            <ChevronRight
                                className="size-4 shrink-0 text-[#6e6e73]"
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
