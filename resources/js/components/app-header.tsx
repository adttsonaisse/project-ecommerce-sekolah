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
    'w-60 rounded-xl border border-[#E6E2D8] bg-white text-[#111827] shadow-lg [&_[data-slot=dropdown-menu-item]]:text-[#111827] [&_[data-slot=dropdown-menu-item]]:focus:bg-[#F3F1EC] [&_[data-slot=dropdown-menu-label]]:text-[#57534E] [&_[data-slot=dropdown-menu-separator]]:bg-[#E6E2D8]';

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
        <header className="sticky top-0 z-30 border-b border-[#E6E2D8] bg-[#FAF9F6]/95 backdrop-blur-sm">
            <div className="mx-auto flex h-14 w-full max-w-7xl items-center justify-between gap-2 px-4 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
                <div className="flex min-w-0 items-center gap-2 lg:shrink-0">
                    <Link
                        href={home()}
                        prefetch
                        className="inline-flex min-h-11 shrink-0 items-center rounded-[10px] focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none"
                    >
                        <AppLogo title="EduCart" subtitle={null} />
                    </Link>
                </div>

                <ProductSearchInput
                    initialQuery={currentSearchQuery}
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
                        className="rounded-[10px] text-[#4B5563] hover:bg-[#F3F1EC] hover:text-[#111827] md:hidden"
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
                                className="rounded-[10px] text-[#4B5563] hover:bg-[#F3F1EC] hover:text-[#0059B8]"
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
                                className="relative hidden rounded-[10px] text-[#4B5563] hover:bg-[#F3F1EC] hover:text-[#0059B8] lg:inline-flex"
                            >
                                <Link href={cartIndex()} aria-label="Keranjang">
                                    <ShoppingCart
                                        className="size-5"
                                        aria-hidden="true"
                                    />
                                    {Boolean(buyerHeader?.cartItemsCount) && (
                                        <span className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-[#0059B8] px-1 text-center text-[11px] leading-5 font-semibold text-white tabular-nums ring-2 ring-[#FAF9F6]">
                                            {buyerHeader?.cartItemsCount}
                                        </span>
                                    )}
                                </Link>
                            </Button>

                            <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                className="relative rounded-[10px] text-[#4B5563] hover:bg-[#F3F1EC] hover:text-[#0059B8]"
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
                                        <span className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-[#0059B8] px-1 text-center text-[11px] leading-5 font-semibold text-white tabular-nums ring-2 ring-[#FAF9F6]">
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
                                />
                            </NotificationDropdown>
                        </>
                    )}

                    {!auth.user && (
                        <div className="hidden items-center gap-2 sm:flex">
                            <Button asChild variant="ghost">
                                <Link href={login()}>Masuk</Link>
                            </Button>
                            <Button asChild>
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
                                    className="h-11 gap-2 rounded-[10px] px-1.5 text-[#111827] hover:bg-[#F3F1EC] md:px-2"
                                >
                                    <Avatar className="size-8 overflow-hidden rounded-full border border-[#E6E2D8]">
                                        <AvatarImage
                                            src={auth.user.avatar}
                                            alt={auth.user.name}
                                        />
                                        <AvatarFallback className="rounded-full bg-[#EDF4FC] text-xs font-bold text-[#004999]">
                                            {getInitials(auth.user.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <span className="hidden max-w-36 truncate text-sm font-semibold text-[#111827] md:block">
                                        {auth.user.name}
                                    </span>
                                    <ChevronDown
                                        className="hidden size-4 text-[#57534E] md:block"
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
                'flex h-11 items-center gap-2 rounded-[10px] px-3.5 text-sm font-semibold text-[#4B5563] transition-colors hover:bg-[#F3F1EC] hover:text-[#111827] focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none',
                isActive &&
                    'bg-[#EDF4FC] text-[#004999] ring-1 ring-[#C7DEF9] hover:bg-[#EDF4FC]',
            )}
        >
            {Icon && <Icon className="size-4" aria-hidden="true" />}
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
