import { Link, router, usePage } from '@inertiajs/react';
import { LayoutDashboard, LogOut, Settings } from 'lucide-react';
import { useState } from 'react';
import {
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Spinner } from '@/components/ui/spinner';
import { UserInfo } from '@/components/user-info';
import { useMobileNavigation } from '@/hooks/use-mobile-navigation';
import { logout } from '@/routes';
import { edit } from '@/routes/profile';
import { leave as leaveShoppingMode } from '@/routes/shopping-mode';
import type { User } from '@/types';

type Props = {
    user: User;
};

export function UserMenuContent({ user }: Props) {
    const cleanup = useMobileNavigation();
    const { shoppingMode } = usePage().props;
    const [processing, setProcessing] = useState(false);
    const isSellerShopping = user.role === 'seller' && shoppingMode === 'buyer';

    const handleLogout = () => {
        if (processing) {
            return;
        }

        cleanup();
        router.flushAll();

        setProcessing(true);
        router.post(
            logout().url,
            {},
            {
                onFinish: () => setProcessing(false),
            },
        );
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
                    className="flex min-h-10 w-full cursor-pointer items-center text-[#ff3b30]"
                    onClick={handleLogout}
                    disabled={processing}
                    data-test="logout-button"
                >
                    {processing ? (
                        <Spinner className="mr-2" />
                    ) : (
                        <LogOut className="mr-2 size-4" aria-hidden="true" />
                    )}
                    <span>{processing ? 'Keluar...' : 'Keluar'}</span>
                </button>
            </DropdownMenuItem>
        </>
    );
}
