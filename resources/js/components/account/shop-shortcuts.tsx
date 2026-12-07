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
                        className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-[12px] border-0 bg-[#f5f5f7] px-2 py-3 text-[#1d1d1f] transition-[box-shadow,background-color] duration-200 hover:shadow-[3px_5px_30px_rgba(0,0,0,0.10)] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                    >
                        <span className="flex size-10 items-center justify-center rounded-[8px] bg-white text-[#0071e3]">
                            <Icon className="size-4.5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-semibold text-[#1d1d1f]">
                            {item.label}
                        </span>
                        <span className="text-xs font-semibold text-[#0071e3] tabular-nums">
                            {item.count}
                        </span>
                    </Link>
                );
            })}
        </div>
    );
}
