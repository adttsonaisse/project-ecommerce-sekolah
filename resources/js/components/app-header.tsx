import { Link, usePage } from '@inertiajs/react';
import { ChevronDown, Heart, Search, ShoppingBag } from 'lucide-react';
import AppLogo from '@/components/app-logo';
import { NotificationBellTrigger } from '@/components/notifications/notification-bell-trigger';
import { NotificationDropdown } from '@/components/notifications/notification-dropdown';
import { ProductSearchInput } from '@/components/search/product-search-input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';
import { useChatUnreadCount } from '@/hooks/use-chat-unread';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useInitials } from '@/hooks/use-initials';
import { cn } from '@/lib/utils';
import { home, login, register } from '@/routes';
import { index as cartIndex } from '@/routes/cart';
import { index as chatsIndex } from '@/routes/chats';
import { index as ordersIndex } from '@/routes/orders';
import { input as searchInput } from '@/routes/search';
import { index as wishlistIndex } from '@/routes/wishlist';
import type { NavItem } from '@/types';

const userMenuClassName =
    'w-60 rounded-[18px] border border-line bg-white text-ink shadow-[0_16px_40px_rgba(15,23,42,0.14)] [&_[data-slot=dropdown-menu-item]]:text-ink [&_[data-slot=dropdown-menu-item]]:focus:bg-canvas [&_[data-slot=dropdown-menu-item]]:focus:text-brand [&_[data-slot=dropdown-menu-label]]:text-subtle [&_[data-slot=dropdown-menu-separator]]:bg-line/60';

export function AppHeader() {
    const { auth, buyerHeader, notificationBadge, shoppingMode } =
        usePage().props;
    const { url } = usePage();
    const { isCurrentUrl, isCurrentOrParentUrl } = useCurrentUrl();

    const getInitials = useInitials();
    const chatUnreadCount = useChatUnreadCount();
    const canShop =
        auth.user?.role === 'buyer' ||
        (auth.user?.role === 'seller' && shoppingMode === 'buyer');
    const currentSearchQuery = getSearchParam(url);
    const cartCount = Number(buyerHeader?.cartItemsCount ?? 0);
    const navItems = getBuyerNavItems(canShop, {
        orders: Number(buyerHeader?.activeOrdersCount ?? 0),
        chat: chatUnreadCount,
    });
    const isCartPage = url.startsWith('/cart') || url.startsWith('/checkout');
    const isAccountPage =
        url.startsWith('/settings') || url.startsWith('/account');

    return (
        <header className="sticky top-0 z-30 bg-canvas/90 px-3 pt-3 pb-2 text-ink backdrop-blur-sm sm:px-5 sm:pt-5">
            <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center gap-2 rounded-full bg-white py-2 pr-1.5 pl-3 sm:h-16 sm:gap-3 sm:pr-2 sm:pl-4 lg:gap-5 lg:pl-[22px]">
                <Link
                    href={home()}
                    prefetch
                    className="inline-flex min-w-0 shrink-0 items-center rounded-full focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <AppLogo title="SmeCart" subtitle={null} />
                </Link>

                <nav
                    aria-label="Navigasi utama pembeli"
                    className="hidden items-center gap-1 lg:flex"
                >
                    {navItems.map((item) => (
                        <BuyerNavLink
                            key={item.title}
                            item={item}
                            isActive={
                                item.title === 'Beranda'
                                    ? isCurrentUrl(item.href)
                                    : isCurrentOrParentUrl(item.href)
                            }
                        />
                    ))}
                </nav>

                <ProductSearchInput
                    initialQuery={currentSearchQuery}
                    variant="header"
                    placeholder="Cari jajanan, merchandise, outlet…"
                    className="hidden min-w-0 flex-1 md:block"
                />

                <div className="ml-auto flex shrink-0 items-center justify-end gap-1 sm:gap-2 md:ml-0">
                    <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="size-9 rounded-full text-subtle hover:bg-canvas hover:text-ink sm:size-10 md:hidden"
                    >
                        <Link
                            href={searchInput({
                                query: currentSearchQuery
                                    ? { q: currentSearchQuery }
                                    : undefined,
                            })}
                            aria-label="Cari produk"
                        >
                            <Search className="size-5" aria-hidden="true" />
                        </Link>
                    </Button>

                    {canShop && (
                        <>
                            <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="hidden rounded-full text-subtle hover:bg-canvas hover:text-ink sm:inline-flex"
                            >
                                <Link
                                    href={wishlistIndex()}
                                    aria-label="Wishlist"
                                >
                                    <Heart
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </Button>

                            <NotificationDropdown
                                notifications={buyerHeader?.notifications}
                                unreadCount={notificationBadge?.count ?? 0}
                                ariaLabel="Notifikasi"
                                emptyTitle="Belum ada notifikasi baru"
                                emptyText="Kabar terbaru soal pesanan kamu akan muncul di sini."
                            >
                                <NotificationBellTrigger
                                    count={notificationBadge?.count ?? 0}
                                    ariaLabel="Notifikasi"
                                    tone="light"
                                    className="size-9 sm:size-11"
                                />
                            </NotificationDropdown>

                            <Link
                                href={cartIndex()}
                                prefetch
                                aria-label={`Keranjang (${cartCount} barang)`}
                                aria-current={isCartPage ? 'page' : undefined}
                                className={cn(
                                    'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-bold text-white transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none sm:h-11 sm:gap-2 sm:px-4',
                                    isCartPage
                                        ? 'bg-brand hover:bg-brand-strong'
                                        : 'bg-ink hover:bg-[#1E293B]',
                                )}
                            >
                                <ShoppingBag
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                <span className="hidden sm:inline">
                                    Keranjang
                                </span>
                                {cartCount > 0 && (
                                    <span
                                        className={cn(
                                            'flex size-5 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums',
                                            isCartPage
                                                ? 'bg-white text-brand'
                                                : 'bg-brand text-white',
                                        )}
                                    >
                                        {cartCount > 99 ? '99' : cartCount}
                                    </span>
                                )}
                            </Link>
                        </>
                    )}

                    {!auth.user && (
                        <div className="flex items-center gap-1.5">
                            <Button
                                asChild
                                variant="ghost"
                                className="hidden text-ink hover:bg-canvas sm:inline-flex"
                            >
                                <Link href={login()}>Masuk</Link>
                            </Button>
                            <Button asChild className="px-5">
                                <Link href={register()}>Daftar</Link>
                            </Button>
                        </div>
                    )}

                    {auth.user && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    type="button"
                                    aria-label="Menu akun"
                                    className={cn(
                                        'inline-flex h-9 shrink-0 items-center gap-2 rounded-full border border-line p-0.5 transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:h-11 sm:py-1 sm:pr-3 sm:pl-1',
                                        isAccountPage &&
                                            'border-brand ring-2 ring-brand/20',
                                    )}
                                >
                                    <Avatar className="size-8 overflow-hidden rounded-full sm:size-9">
                                        <AvatarImage
                                            src={auth.user.avatar}
                                            alt={auth.user.name}
                                        />
                                        <AvatarFallback className="rounded-full bg-[#FDE68A] text-xs font-extrabold text-[#92400E]">
                                            {getInitials(auth.user.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <ChevronDown
                                        className="hidden size-3.5 text-subtle sm:block"
                                        aria-hidden="true"
                                    />
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                className={userMenuClassName}
                                align="end"
                            >
                                <UserMenuContent user={auth.user} />
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            </div>
        </header>
    );
}

function getSearchParam(pageUrl: string): string {
    try {
        const params = new URL(pageUrl, 'http://localhost').searchParams;

        return params.get('q') ?? params.get('search') ?? '';
    } catch {
        return '';
    }
}

type BuyerNavItem = NavItem & { badgeCount?: number };

function BuyerNavLink({
    item,
    isActive,
}: {
    item: BuyerNavItem;
    isActive: boolean;
}) {
    return (
        <Link
            href={item.href}
            prefetch
            aria-current={isActive ? 'page' : undefined}
            className={cn(
                'flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                isActive
                    ? 'bg-ink text-white'
                    : 'text-subtle hover:bg-canvas hover:text-ink',
            )}
        >
            <span>{item.title}</span>
            {Boolean(item.badgeCount) && (
                <span className="flex size-[18px] items-center justify-center rounded-full bg-brand text-[10px] font-extrabold text-white tabular-nums">
                    {item.badgeCount! > 9 ? '9+' : item.badgeCount}
                </span>
            )}
        </Link>
    );
}

function getBuyerNavItems(
    canShop: boolean,
    counts: { orders: number; chat: number },
): BuyerNavItem[] {
    return [
        { title: 'Beranda', href: home() },
        ...(canShop
            ? [
                  {
                      title: 'Pesanan saya',
                      href: ordersIndex(),
                      badgeCount: counts.orders,
                  },
                  {
                      title: 'Chat',
                      href: chatsIndex(),
                      badgeCount: counts.chat,
                  },
              ]
            : []),
    ];
}
