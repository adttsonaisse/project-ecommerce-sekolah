import { Link, usePage } from '@inertiajs/react';
import {
    Home as HomeIcon,
    LogIn,
    PackageCheck,
    ShoppingCart,
    UserPlus,
    UserRound,
} from 'lucide-react';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn } from '@/lib/utils';
import { home, login, register } from '@/routes';
import { index as cartIndex } from '@/routes/cart';
import { index as ordersIndex } from '@/routes/orders';
import { edit as profileEdit } from '@/routes/profile';
import type { NavItem } from '@/types';

type BottomTab = {
    title: string;
    href: NavItem['href'];
    icon: typeof HomeIcon;
    badgeCount?: number;
};

export function BuyerBottomNav() {
    const { auth, buyerHeader, shoppingMode } = usePage().props;
    const { isCurrentUrl, isCurrentOrParentUrl } = useCurrentUrl();
    const canShop =
        auth.user?.role === 'buyer' ||
        (auth.user?.role === 'seller' && shoppingMode === 'buyer');

    const cartCount = Number(buyerHeader?.cartItemsCount ?? 0);

    const tabs: BottomTab[] = canShop
        ? [
              { title: 'Beranda', href: home(), icon: HomeIcon },
              {
                  title: 'Keranjang',
                  href: cartIndex(),
                  icon: ShoppingCart,
                  badgeCount: cartCount,
              },
              { title: 'Pesanan', href: ordersIndex(), icon: PackageCheck },
              { title: 'Akun', href: profileEdit(), icon: UserRound },
          ]
        : [
              { title: 'Beranda', href: home(), icon: HomeIcon },
              { title: 'Masuk', href: login(), icon: LogIn },
              { title: 'Daftar', href: register(), icon: UserPlus },
          ];

    return (
        <nav
            aria-label="Navigasi utama mobile"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E6E2D8] bg-white/95 backdrop-blur-sm lg:hidden pb-[env(safe-area-inset-bottom)]"
        >
            <div
                className={cn(
                    'mx-auto grid max-w-lg items-stretch',
                    canShop ? 'grid-cols-4' : 'grid-cols-3',
                )}
            >
                {tabs.map((tab) => {
                    const active =
                        tab.title === 'Beranda'
                            ? isCurrentUrl(tab.href)
                            : isCurrentOrParentUrl(tab.href);
                    const Icon = tab.icon;

                    return (
                        <Link
                            key={tab.title}
                            href={tab.href}
                            prefetch
                            aria-current={active ? 'page' : undefined}
                            className={cn(
                                'relative flex min-h-14 flex-col items-center justify-center gap-0.5 px-2 py-1.5 text-[11px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none',
                                active
                                    ? 'text-[#0059B8]'
                                    : 'text-[#57534E] hover:text-[#111827]',
                            )}
                        >
                            {active && (
                                <span
                                    aria-hidden="true"
                                    className="absolute top-0 h-0.5 w-8 rounded-full bg-[#0059B8]"
                                />
                            )}
                            <span className="relative">
                                <Icon className="size-5" aria-hidden="true" />
                                {Boolean(tab.badgeCount) && (
                                    <span className="absolute -top-1.5 -right-2.5 min-w-4 rounded-full bg-[#0059B8] px-1 text-center text-[10px] leading-4 font-bold text-white ring-2 ring-white tabular-nums">
                                        {tab.badgeCount! > 99
                                            ? '99+'
                                            : tab.badgeCount}
                                    </span>
                                )}
                            </span>
                            <span>{tab.title}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}

export function BuyerBottomNavSpacer() {
    return (
        <div
            aria-hidden="true"
            className="h-[calc(3.75rem+env(safe-area-inset-bottom))] shrink-0 bg-[#FAF9F6] lg:hidden"
        />
    );
}
