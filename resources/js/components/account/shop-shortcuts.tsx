import { Link } from '@inertiajs/react';
import { Heart, PackageCheck, ShoppingCart } from 'lucide-react';
import { ACCOUNT_MENU } from './account-menu-config';
import type { AccountSummary } from './account-menu-config';

const ICONS = {
    orders: PackageCheck,
    wishlist: Heart,
    cart: ShoppingCart,
} as const;

export function ShopShortcuts({ summary }: { summary: AccountSummary }) {
    const items = ACCOUNT_MENU.shortcuts(summary);

    return (
        <div className="grid grid-cols-3 gap-3">
            {items.map((item) => {
                const Icon = ICONS[item.key];

                return (
                    <Link
                        key={item.key}
                        href={item.href}
                        className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#E6E2D8] bg-white px-2 py-3 text-[#111827] transition-colors hover:border-[#0059B8]/50 hover:bg-[#EDF4FC]/40 focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none"
                    >
                        <span className="flex size-10 items-center justify-center rounded-xl bg-[#EDF4FC] text-[#004999]">
                            <Icon className="size-4.5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-semibold text-[#111827]">
                            {item.label}
                        </span>
                        <span className="text-xs font-bold text-[#0059B8] tabular-nums">
                            {item.count}
                        </span>
                    </Link>
                );
            })}
        </div>
    );
}
