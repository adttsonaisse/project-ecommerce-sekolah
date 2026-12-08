import { Link, usePage } from '@inertiajs/react';
import {
    House,
    LogIn,
    MessageCircle,
    Receipt,
    Search,
    UserPlus,
    UserRound,
} from 'lucide-react';
import { useChatUnreadCount } from '@/hooks/use-chat-unread';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { cn } from '@/lib/utils';
import { home, login, register } from '@/routes';
import { index as chatsIndex } from '@/routes/chats';
import { index as ordersIndex } from '@/routes/orders';
import { edit as profileEdit } from '@/routes/profile';
import { input as searchInput } from '@/routes/search';
import type { NavItem } from '@/types';

type BottomTab = {
    title: string;
    href: NavItem['href'];
    icon: typeof House;
    badgeCount?: number;
};

export function BuyerBottomNav() {
    const { auth, buyerHeader, shoppingMode } = usePage().props;
    const { isCurrentUrl, isCurrentOrParentUrl } = useCurrentUrl();
    const canShop =
        auth.user?.role === 'buyer' ||
        (auth.user?.role === 'seller' && shoppingMode === 'buyer');

    const activeOrders = Number(buyerHeader?.activeOrdersCount ?? 0);
    const chatUnread = useChatUnreadCount();

    const tabs: BottomTab[] = canShop
        ? [
              { title: 'Beranda', href: home(), icon: House },
              { title: 'Cari', href: searchInput(), icon: Search },
              {
                  title: 'Pesanan',
                  href: ordersIndex(),
                  icon: Receipt,
                  badgeCount: activeOrders,
              },
              {
                  title: 'Chat',
                  href: chatsIndex(),
                  icon: MessageCircle,
                  badgeCount: chatUnread,
              },
              { title: 'Akun', href: profileEdit(), icon: UserRound },
          ]
        : [
              { title: 'Beranda', href: home(), icon: House },
              { title: 'Cari', href: searchInput(), icon: Search },
              { title: 'Masuk', href: login(), icon: LogIn },
              { title: 'Daftar', href: register(), icon: UserPlus },
          ];

    return (
        <nav
            aria-label="Navigasi utama mobile"
            className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-[420px] lg:hidden"
        >
            <div className="flex h-[60px] gap-0.5 rounded-[30px] border border-line bg-white/90 p-1.5 shadow-[0_8px_24px_rgba(15,23,42,0.1)] backdrop-blur-md">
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
                                'flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-[24px] text-[10px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                active
                                    ? 'bg-brand-soft text-brand'
                                    : 'text-subtle hover:text-ink',
                            )}
                        >
                            <span className="relative">
                                <Icon
                                    className="size-[22px]"
                                    aria-hidden="true"
                                />
                                {Boolean(tab.badgeCount) && (
                                    <span className="absolute -top-1 -right-1.5 flex size-4 items-center justify-center rounded-full bg-brand text-[9px] font-extrabold text-white tabular-nums ring-[1.5px] ring-white">
                                        {tab.badgeCount! > 9
                                            ? '9+'
                                            : tab.badgeCount}
                                    </span>
                                )}
                            </span>
                            <span className="truncate">{tab.title}</span>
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
            className="h-[calc(5.5rem+env(safe-area-inset-bottom))] shrink-0 lg:hidden"
        />
    );
}
