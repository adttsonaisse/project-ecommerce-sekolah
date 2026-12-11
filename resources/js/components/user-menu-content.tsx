import { Link, router, usePage } from '@inertiajs/react';
import {
    Handshake,
    Heart,
    LayoutDashboard,
    LogOut,
    MessageCircle,
    MessageSquareHeart,
    Receipt,
    Settings,
    ShoppingBag,
    Store,
} from 'lucide-react';
import { requestLogout } from '@/components/logout-dialog';
import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { UserInfo } from '@/components/user-info';
import { useChatUnreadCount } from '@/hooks/use-chat-unread';
import { useInitials } from '@/hooks/use-initials';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { requestFeedback } from '@/lib/feedback';
import { index as chatsIndex } from '@/routes/chats';
import { index as consignmentsIndex } from '@/routes/consignments';
import { index as ordersIndex } from '@/routes/orders';
import { edit } from '@/routes/profile';
import { index as sellerApplicationIndex } from '@/routes/seller-application';
import {
    enter as enterShoppingMode,
    leave as leaveShoppingMode,
} from '@/routes/shopping-mode';
import { index as wishlistIndex } from '@/routes/wishlist';
import type { User } from '@/types';

type Props = {
    user: User;
};

export function UserMenuContent({ user }: Props) {
    const cleanup = useMobileNavigation();
    const { shoppingMode } = usePage().props;
    const isSellerShopping = user.role === 'seller' && shoppingMode === 'buyer';
    const isSellerConsole = user.role === 'seller' && shoppingMode !== 'buyer';

    const handleLogout = () => {
        cleanup();
        requestLogout(user);
    };

    if (user.role === 'buyer' || isSellerShopping) {
        return <ShopperMenu user={user} onLogout={handleLogout} />;
    }

    return (
        <>
            <DropdownMenuLabel className="p-0 font-normal">
                <div className="flex items-center gap-2 px-2 py-2 text-left text-sm">
                    <UserInfo user={user} showEmail={true} />
                </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
                {isSellerConsole && (
                    <DropdownMenuItem asChild>
                        <button
                            type="button"
                            className="flex min-h-10 w-full cursor-pointer items-center"
                            onClick={() => {
                                cleanup();
                                router.post(enterShoppingMode().url);
                            }}
                        >
                            <ShoppingBag
                                className="mr-2 size-4"
                                aria-hidden="true"
                            />
                            <span>Mode Belanja</span>
                        </button>
                    </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                    <Link
                        className="flex min-h-10 w-full cursor-pointer items-center"
                        href={edit()}
                        prefetch
                        onClick={cleanup}
                    >
                        <Settings className="mr-2 size-4" aria-hidden="true" />
                        <span>Pengaturan</span>
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                    <button
                        type="button"
                        className="flex min-h-10 w-full cursor-pointer items-center"
                        onClick={() => {
                            cleanup();
                            requestFeedback();
                        }}
                    >
                        <MessageSquareHeart
                            className="mr-2 size-4"
                            aria-hidden="true"
                        />
                        <span>Kritik & saran</span>
                    </button>
                </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
                <button
                    type="button"
                    className="flex min-h-10 w-full cursor-pointer items-center text-[#B91C1C]"
                    onClick={handleLogout}
                    data-test="logout-button"
                >
                    <LogOut className="mr-2 size-4" aria-hidden="true" />
                    <span>Keluar</span>
                </button>
            </DropdownMenuItem>
        </>
    );
}

/** SmeCart "Buyer Home · Account Menu". */
function ShopperMenu({ user, onLogout }: { user: User; onLogout: () => void }) {
    const getInitials = useInitials();
    const unreadChats = useChatUnreadCount();
    const isSeller = user.role === 'seller';

    const links = [
        { label: 'Pesanan saya', icon: Receipt, href: ordersIndex() },
        { label: 'Wishlist', icon: Heart, href: wishlistIndex() },
        { label: 'Titip jual', icon: Handshake, href: consignmentsIndex() },
        {
            label: 'Chat',
            icon: MessageCircle,
            href: chatsIndex(),
            aside: unreadChats > 0 ? unreadChats : undefined,
        },
        { label: 'Pengaturan', icon: Settings, href: edit() },
    ];

    return (
        <>
            <DropdownMenuLabel className="flex items-center gap-2.5 px-3 pt-2 pb-2.5 font-normal">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[#FEF3C7] text-xs font-extrabold text-[#92400E]">
                    {getInitials(user.name)}
                </span>
                <span className="flex min-w-0 flex-col gap-px">
                    <span className="truncate text-[13px] font-extrabold text-ink">
                        {user.name}
                    </span>
                    <span className="truncate text-[11px] font-medium text-subtle">
                        {user.email}
                    </span>
                </span>
            </DropdownMenuLabel>
            <DropdownMenuGroup>
                {links.map(({ label, icon: Icon, href, aside }) => (
                    <DropdownMenuItem key={label} asChild>
                        <Link href={href} className="cursor-pointer">
                            <Icon aria-hidden="true" />
                            <span className="flex-1">{label}</span>
                            {aside !== undefined && (
                                <span className="text-[11px] font-medium text-subtle tabular-nums">
                                    {aside}
                                </span>
                            )}
                        </Link>
                    </DropdownMenuItem>
                ))}
                <DropdownMenuItem
                    className="cursor-pointer"
                    onSelect={requestFeedback}
                >
                    <MessageSquareHeart aria-hidden="true" />
                    Kritik & saran
                </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            {isSeller ? (
                <DropdownMenuItem
                    className="cursor-pointer text-brand focus:text-brand"
                    onSelect={() => router.post(leaveShoppingMode().url)}
                >
                    <LayoutDashboard aria-hidden="true" />
                    Dashboard penjual
                </DropdownMenuItem>
            ) : (
                <DropdownMenuItem asChild>
                    <Link
                        href={sellerApplicationIndex()}
                        className="cursor-pointer text-brand focus:text-brand"
                    >
                        <Store aria-hidden="true" />
                        Buka toko sendiri
                    </Link>
                </DropdownMenuItem>
            )}
            <DropdownMenuItem
                variant="destructive"
                className="cursor-pointer"
                onSelect={onLogout}
                data-test="logout-button"
            >
                <LogOut aria-hidden="true" />
                Keluar
            </DropdownMenuItem>
        </>
    );
}
