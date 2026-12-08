import { Link, router, usePage } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useState } from 'react';
import { getSearchConfig } from '@/components/app-sidebar-header';
import { NotificationBellTrigger } from '@/components/notifications/notification-bell-trigger';
import { NotificationDropdown } from '@/components/notifications/notification-dropdown';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useInitials } from '@/hooks/use-initials';
import { cn } from '@/lib/utils';
import { index as notificationsIndex } from '@/routes/notifications';

const roleLabels: Record<string, string> = {
    admin: 'Super Admin',
    admin_jurusan: 'Admin Jurusan',
    seller: 'Penjual',
    buyer: 'Pembeli',
    picket_officer: 'Petugas Piket',
};

export const workspaceUserMenuClassName =
    'w-60 rounded-[18px] border border-line bg-white text-ink shadow-[0_16px_40px_rgba(15,23,42,0.14)] [&_[data-slot=dropdown-menu-item]]:text-ink [&_[data-slot=dropdown-menu-item]]:focus:bg-canvas [&_[data-slot=dropdown-menu-item]]:focus:text-brand [&_[data-slot=dropdown-menu-label]]:text-subtle [&_[data-slot=dropdown-menu-separator]]:bg-line/60';

/** Role-aware notification list for the workspace bell. */
export function useWorkspaceNotifications() {
    const {
        adminHeader,
        adminJurusanHeader,
        auth,
        notificationBadge,
        picketOfficerHeader,
        sellerHeader,
    } = usePage().props;
    const role = auth.user?.role;
    const roleLabel = role ? roleLabels[role] : undefined;

    const notifications =
        role === 'seller'
            ? sellerHeader?.notifications
            : role === 'admin_jurusan'
              ? (adminJurusanHeader?.notifications ??
                adminHeader?.notifications)
              : role === 'admin'
                ? adminHeader?.notifications
                : role === 'picket_officer'
                  ? picketOfficerHeader?.notifications
                  : undefined;

    return {
        notifications,
        unreadCount: notificationBadge?.count ?? 0,
        ariaLabel:
            role === 'seller' || !roleLabel
                ? 'Notifikasi'
                : `Notifikasi ${roleLabel}`,
        roleLabel,
    };
}

export function WorkspaceBell({ className }: { className?: string }) {
    const { notifications, unreadCount, ariaLabel } =
        useWorkspaceNotifications();
    const { isCurrentOrParentUrl } = useCurrentUrl();
    const onNotifications = isCurrentOrParentUrl(notificationsIndex());

    return (
        <NotificationDropdown
            notifications={notifications}
            unreadCount={unreadCount}
            ariaLabel={ariaLabel}
        >
            <NotificationBellTrigger
                count={unreadCount}
                ariaLabel={ariaLabel}
                className={cn(
                    'bg-white text-ink hover:bg-white aria-expanded:bg-ink aria-expanded:text-white aria-expanded:hover:bg-ink',
                    onNotifications && 'bg-ink text-white hover:bg-ink',
                    className,
                )}
            />
        </NotificationDropdown>
    );
}

export function WorkspaceAccountButton({ className }: { className?: string }) {
    const { auth } = usePage().props;
    const getInitials = useInitials();

    if (!auth.user) {
        return null;
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label="Menu akun"
                    className={cn(
                        'inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-shadow focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none aria-expanded:ring-2 aria-expanded:ring-brand/30',
                        className,
                    )}
                >
                    <Avatar className="size-11 overflow-hidden rounded-full">
                        <AvatarImage
                            src={auth.user.avatar}
                            alt={auth.user.name}
                        />
                        <AvatarFallback className="rounded-full bg-brand-soft text-sm font-extrabold text-brand">
                            {getInitials(auth.user.name)}
                        </AvatarFallback>
                    </Avatar>
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                className={workspaceUserMenuClassName}
                align="end"
            >
                <UserMenuContent user={auth.user} />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function WorkspaceSearchPill({ className }: { className?: string }) {
    const { auth } = usePage().props;
    const [search, setSearch] = useState('');
    const query = search.trim();
    const config = getSearchConfig(auth.user?.role, query);

    if (!config) {
        return null;
    }

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();

                if (query) {
                    router.visit(config.targets[0].href);
                }
            }}
            className={cn('group relative w-[280px]', className)}
        >
            <Search
                className="pointer-events-none absolute top-1/2 left-[18px] size-4 -translate-y-1/2 text-subtle"
                aria-hidden="true"
            />
            <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                type="search"
                placeholder={config.placeholder}
                aria-label={config.ariaLabel}
                className="h-11 w-full rounded-full border border-transparent bg-white pr-4 pl-11 text-[13px] font-medium text-ink outline-none placeholder:text-[#94A3B8] focus-visible:border-brand"
            />
            {query && (
                <div className="absolute top-13 right-0 z-30 hidden w-full rounded-[22px] border border-line bg-white p-1.5 shadow-[0_16px_40px_rgba(15,23,42,0.14)] group-focus-within:block">
                    {config.targets.map(({ label, icon: Icon, href }) => (
                        <Link
                            key={label}
                            href={href}
                            className="flex min-h-10 items-center gap-2 rounded-[14px] px-3 py-2 text-sm font-semibold text-ink hover:bg-canvas hover:text-brand focus-visible:bg-canvas focus-visible:outline-none"
                        >
                            <Icon className="size-4" aria-hidden="true" />
                            <span>Cari di {label}</span>
                        </Link>
                    ))}
                </div>
            )}
        </form>
    );
}

/** Bell + avatar cluster that ends every workspace header row on desktop. */
export function WorkspaceUtilities({ className }: { className?: string }) {
    return (
        <div className={cn('flex shrink-0 items-center gap-3', className)}>
            <WorkspaceBell />
            <WorkspaceAccountButton />
        </div>
    );
}
