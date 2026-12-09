import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { index as ordersIndex } from '@/routes/orders';
import { ACCOUNT_MENU } from './account-menu-config';
import type { AccountSummary } from './account-menu-config';

export function OrderStatusStrip({ summary }: { summary: AccountSummary }) {
    const items = ACCOUNT_MENU.orderStrip(summary);

    return (
        <section
            aria-label="Pesanan saya"
            className="rounded-[28px] bg-white p-3 sm:p-4"
        >
            <Link
                href={ordersIndex()}
                className="flex min-h-11 items-center justify-between rounded-[16px] px-3 py-2 transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
                <span className="text-base font-extrabold text-ink">
                    Pesanan Saya
                </span>
                <span className="flex items-center gap-1 text-xs font-bold text-brand">
                    Lihat semua{' '}
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                </span>
            </Link>
            <div className="mt-1.5 grid grid-cols-4 gap-2">
                {items.map((s) => (
                    <Link
                        key={s.key}
                        href={ordersIndex({ query: { status: s.key } })}
                        className="flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-[16px] bg-canvas px-1 py-2 text-center transition-colors hover:bg-brand-soft focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        <span className="text-lg font-extrabold text-ink tabular-nums">
                            {s.count > 99 ? '99+' : s.count}
                        </span>
                        <span className="text-[11px] leading-tight font-medium text-subtle">
                            {s.label}
                        </span>
                    </Link>
                ))}
            </div>
        </section>
    );
}
