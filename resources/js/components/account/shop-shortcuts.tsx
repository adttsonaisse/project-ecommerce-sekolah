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
                        className="flex min-h-24 min-w-0 flex-col items-center justify-center gap-1 rounded-[24px] bg-white px-2 py-3 text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        <span className="flex size-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                            <Icon className="size-4.5" aria-hidden="true" />
                        </span>
                        <span className="text-xs font-semibold text-subtle">
                            {item.label}
                        </span>
                        <span className="text-base font-extrabold text-ink tabular-nums">
                            {item.count}
                        </span>
                    </Link>
                );
            })}
        </div>
    );
}
