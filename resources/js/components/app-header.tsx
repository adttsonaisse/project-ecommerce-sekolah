import { Link, usePage } from '@inertiajs/react';
import {
    ChevronDown,
    Heart,
    Home as HomeIcon,
    MessageCircle,
    PackageCheck,
    Search,
    ShoppingCart,
} from 'lucide-react';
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
    'w-60 rounded-[12px] border-0 bg-white/95 text-[#1d1d1f] shadow-[3px_5px_30px_rgba(0,0,0,0.22)] backdrop-blur-[20px] [&_[data-slot=dropdown-menu-item]]:text-[#1d1d1f] [&_[data-slot=dropdown-menu-item]]:focus:bg-[#f5f5f7] [&_[data-slot=dropdown-menu-item]]:focus:text-[#0071e3] [&_[data-slot=dropdown-menu-label]]:text-[#6e6e73] [&_[data-slot=dropdown-menu-separator]]:bg-[#d2d2d7]/60';

export function AppHeader() {
    const { auth, buyerHeader, notificationBadge, shoppingMode } =
        usePage().props;
    const { url } = usePage();
    const { isCurrentUrl } = useCurrentUrl();

    const getInitials = useInitials();
    const chatUnreadCount = useChatUnreadCount();
    const canShop =
        auth.user?.role === 'buyer' ||
        (auth.user?.role === 'seller' && shoppingMode === 'buyer');
    const currentSearchQuery = getSearchParam(url);
    const navItems = getBuyerNavItems(canShop);

    return (
        <header className="sticky top-0 z-30 border-b border-[#d2d2d7]/60 bg-white/85 text-[#1d1d1f] backdrop-blur-[20px]">
            <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-4 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
                <div className="flex min-w-0 items-center gap-2 lg:shrink-0">
                    <Link
                        href={home()}
                        prefetch
                        className="inline-flex min-h-11 shrink-0 items-center rounded-[8px] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
                    >
                        <AppLogo
                            title="EduCart"
                            subtitle={null}
                            variant="light"
                        />
                    </Link>
                </div>

                <ProductSearchInput
                    initialQuery={currentSearchQuery}
                    variant="header"
                    className="hidden max-w-xl md:block"
                />

                <nav
                    aria-label="Navigasi utama pembeli"
                    className="hidden items-center gap-1 lg:flex"
                >
                    {navItems.map((item) => (
                        <BuyerNavLink
                            key={item.title}
                            item={item}
                            isActive={isCurrentUrl(item.href)}
                        />
                    ))}
                </nav>

                <div className="flex shrink-0 items-center justify-end gap-1 sm:gap-2">
                    <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f] md:hidden"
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
                                className="rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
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

                            <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="relative hidden rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f] lg:inline-flex"
                            >
                                <Link href={cartIndex()} aria-label="Keranjang">
                                    <ShoppingCart
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                    {Boolean(buyerHeader?.cartItemsCount) && (
                                        <span className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-[#0071e3] px-1 text-center text-[11px] leading-5 font-semibold text-white tabular-nums ring-2 ring-white">
                                            {buyerHeader?.cartItemsCount}
                                        </span>
                                    )}
                                </Link>
                            </Button>

                            <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="relative rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                            >
                                <Link
                                    href={chatsIndex()}
                                    aria-label="Chat Pesanan"
                                >
                                    <MessageCircle
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                    {chatUnreadCount > 0 && (
                                        <span className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-[#0071e3] px-1 text-center text-[11px] leading-5 font-semibold text-white tabular-nums ring-2 ring-white">
                                            {chatUnreadCount}
                                        </span>
                                    )}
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
                                />
                            </NotificationDropdown>
                        </>
                    )}

                    {!auth.user && (
                        <div className="hidden items-center gap-2 sm:flex">
                            <Button
                                asChild
                                variant="ghost"
                                className="text-[#1d1d1f] hover:bg-[#f5f5f7] hover:text-[#0071e3]"
                            >
                                <Link href={login()}>Masuk</Link>
                            </Button>
                            <Button asChild className="rounded-[980px] px-4">
                                <Link href={register()}>Daftar</Link>
                            </Button>
                        </div>
                    )}

                    {auth.user && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="h-11 gap-2 rounded-[8px] px-1.5 text-[#1d1d1f] hover:bg-[#f5f5f7] md:px-2"
                                >
                                    <Avatar className="size-8 overflow-hidden rounded-full border border-[#d2d2d7]">
                                        <AvatarImage
                                            src={auth.user.avatar}
                                            alt={auth.user.name}
                                        />
                                        <AvatarFallback className="rounded-full bg-[#0071e3]/10 text-xs font-semibold text-[#0071e3]">
                                            {getInitials(auth.user.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="hidden max-w-36 truncate text-sm font-medium text-[#1d1d1f] md:block">
                                        {auth.user.name}
                                    </span>
                                    <ChevronDown
                                        className="hidden size-4 text-[#6e6e73] md:block"
                                        aria-hidden="true"
                                    />
                                </Button>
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

function BuyerNavLink({
    item,
    isActive,
}: {
    item: NavItem;
    isActive: boolean;
}) {
    const Icon = item.icon;

    return (
        <Link
            href={item.href}
            prefetch
            aria-current={isActive ? 'page' : undefined}
            className={cn(
                'flex h-10 items-center gap-2 rounded-[8px] px-3.5 text-sm font-medium text-[#6e6e73] transition-colors hover:bg-[#f5f5f7] hover:text-[#1d1d1f] focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none',
                isActive && 'bg-[#f5f5f7] font-semibold text-[#1d1d1f]',
            )}
        >
            {Icon && (
                <Icon
                    className={cn('size-4', isActive && 'text-[#0071e3]')}
                    aria-hidden="true"
                />
            )}
            <span>{item.title}</span>
        </Link>
    );
}

function getBuyerNavItems(isBuyer: boolean): NavItem[] {
    return [
        { title: 'Beranda', href: home(), icon: HomeIcon },
        ...(isBuyer
            ? [{ title: 'Pesanan', href: ordersIndex(), icon: PackageCheck }]
            : []),
    ];
}
