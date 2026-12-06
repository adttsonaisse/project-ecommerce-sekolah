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
            className="rounded-2xl border border-[#E6E2D8] bg-white p-3"
        >
            <Link
                href={ordersIndex()}
                className="flex min-h-11 items-center justify-between rounded-xl px-3 py-2 transition-colors hover:bg-[#FAF9F6] focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none"
            >
                <span className="font-heading text-sm font-bold text-[#111827]">
                    Pesanan Saya
                </span>
                <span className="flex items-center gap-1 text-xs font-semibold text-[#0059B8]">
                    Lihat semua{' '}
                    <ChevronRight className="size-3.5" aria-hidden="true" />
                </span>
            </Link>
            <div className="mt-1 grid grid-cols-4 gap-1.5">
                {items.map((s) => (
                    <Link
                        key={s.key}
                        href={ordersIndex({ query: { status: s.key } })}
                        className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-center transition-colors hover:bg-[#FAF9F6] focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none"
                    >
                        <span className="font-heading text-base font-bold text-[#111827] tabular-nums">
                            {s.count > 99 ? '99+' : s.count}
                        </span>
                        <span className="text-[11px] font-medium text-[#57534E]">
                            {s.label}
                        </span>
                    </Link>
                ))}
            </div>
        </section>
    );
}
