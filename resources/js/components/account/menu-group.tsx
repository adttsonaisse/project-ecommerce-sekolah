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
            className="overflow-hidden rounded-2xl border border-[#E6E2D8] bg-white"
        >
            <h2 className="border-b border-[#F3F1EC] px-4 py-3 text-xs font-bold tracking-wider text-[#57534E] uppercase">
                {title}
            </h2>
            <div className="divide-y divide-[#F3F1EC]">
                {items.map((item) => {
                    const Icon = item.icon;
                    const isDanger = item.tone === 'danger';
                    const cls =
                        'flex min-h-14 w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-[#FAF9F6] focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:ring-inset focus-visible:outline-none';
                    const inner = (
                        <>
                            <span
                                className={
                                    isDanger
                                        ? 'flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FEE2E2] text-[#991B1B]'
                                        : 'flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F3F1EC] text-[#4B5563]'
                                }
                            >
                                <Icon className="size-4.5" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span
                                    className={
                                        isDanger
                                            ? 'block truncate text-sm font-semibold text-[#991B1B]'
                                            : 'block truncate text-sm font-semibold text-[#111827]'
                                    }
                                >
                                    {item.label}
                                </span>
                                <span className="block truncate text-xs text-[#57534E]">
                                    {item.description}
                                </span>
                            </span>
                            <ChevronRight
                                className="size-4 shrink-0 text-[#57534E]"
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
