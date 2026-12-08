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
            className="rounded-[12px] border-0 bg-canvas p-3"
        >
            <Link
                href={ordersIndex()}
                className="flex min-h-11 items-center justify-between rounded-[8px] px-3 py-2 transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
                <span className="font-heading text-sm font-semibold tracking-[-0.018em] text-ink">
                    Pesanan Saya
                </span>
                <span className="flex items-center gap-1 text-xs font-medium text-brand">
                    Lihat semua{' '}
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                </span>
            </Link>
            <div className="mt-1.5 grid grid-cols-4 gap-2">
                {items.map((s) => (
                    <Link
                        key={s.key}
                        href={ordersIndex({ query: { status: s.key } })}
                        className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-[8px] bg-white px-1 py-2 text-center transition-[box-shadow,background-color] hover:shadow-[3px_5px_30px_rgba(0,0,0,0.08)] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        <span className="font-heading text-base font-semibold tracking-[-0.021em] text-ink tabular-nums">
                            {s.count > 99 ? '99+' : s.count}
                        </span>
                        <span className="text-[11px] font-medium text-subtle">
                            {s.label}
                        </span>
                    </Link>
                ))}
            </div>
        </section>
    );
}
