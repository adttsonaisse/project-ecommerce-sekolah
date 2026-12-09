import { Link, router, usePage } from '@inertiajs/react';
import { LayoutDashboard, LogOut, Settings, ShoppingBag } from 'lucide-react';
import { requestLogout } from '@/components/logout-dialog';
import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { UserInfo } from '@/components/user-info';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { edit } from '@/routes/profile';
import {
    enter as enterShoppingMode,
    leave as leaveShoppingMode,
} from '@/routes/shopping-mode';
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
                {isSellerShopping && (
                    <DropdownMenuItem asChild>
                        <button
                            type="button"
                            className="flex min-h-10 w-full cursor-pointer items-center"
                            onClick={() => router.post(leaveShoppingMode().url)}
                        >
                            <LayoutDashboard
                                className="mr-2 size-4"
                                aria-hidden="true"
                            />
                            <span>Dashboard Seller</span>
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
