import { Link, router } from '@inertiajs/react';
import { ArrowRight, Bell } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { NotificationRow } from '@/components/notifications/notification-row';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { index as notificationsIndex } from '@/routes/notifications';
import type { NotificationForDropdown } from '@/types/notifications';

const desktopMenuClassName =
    'flex w-[420px] max-w-[calc(100vw-1.5rem)] max-h-[34rem] flex-col gap-1 overflow-hidden rounded-[28px] border-0 bg-white px-3 pt-5 pb-3 shadow-[0_18px_48px_rgba(15,23,42,0.18)] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]';

const desktopMenuStyle = {
    maxHeight: 'var(--radix-dropdown-menu-content-available-height)',
} as const;

type NotificationDropdownProps = {
    /** Rendered inside the trigger slot */
    children: React.ReactNode;
    notifications: NotificationForDropdown[] | undefined;
    unreadCount: number;
    ariaLabel?: string;
    emptyTitle?: string;
    emptyText?: string;
};

/**
 * Shared bell panel for every role, as in the SmeCart "Notifications Open"
 * frame: an anchored dropdown on desktop, a bottom sheet on mobile.
 */
export function NotificationDropdown({
    children,
    notifications,
    unreadCount,
    ariaLabel = 'Notifikasi',
    emptyTitle = 'Tidak ada notifikasi baru',
    emptyText = 'Kabar terbaru akan muncul di sini',
}: NotificationDropdownProps) {
    const items = useMemo(() => notifications ?? [], [notifications]);
    const isMobile = useIsMobile();
    const [mounted, setMounted] = useState(false);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
    }, []);

    // POST /notifications/mark-all-as-read has no route name; derive it from
    // the index helper so the prefix stays defined in one place.
    const markAllAsRead = () => {
        router.post(
            `${notificationsIndex().url}/mark-all-as-read`,
            {},
            { preserveScroll: true },
        );
    };

    const body = (
        <>
            <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 px-2 pb-2.5">
                <div className="flex min-w-0 items-center gap-2">
                    <h3 className="min-w-0 truncate text-base font-extrabold text-ink">
                        {ariaLabel}
                    </h3>
                    {unreadCount > 0 && (
                        <span className="shrink-0 rounded-full bg-brand px-2 py-0.5 text-[11px] font-bold whitespace-nowrap text-white">
                            {unreadCount > 99 ? '99+' : unreadCount} baru
                        </span>
                    )}
                </div>
                {unreadCount > 0 && (
                    <button
                        type="button"
                        onClick={markAllAsRead}
                        className="shrink-0 rounded-full text-xs font-bold whitespace-nowrap text-brand hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        Tandai semua dibaca
                    </button>
                )}
            </div>

            {items.length > 0 ? (
                <div className="-mx-1 flex min-h-0 flex-1 flex-col gap-1 overflow-x-hidden overflow-y-auto overscroll-contain px-1">
                    {items.map((notification) => (
                        <NotificationRow
                            key={notification.key}
                            notification={notification}
                            onNavigate={() => setOpen(false)}
                        />
                    ))}
                </div>
            ) : (
                <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
                    <span className="mb-3 grid size-12 place-items-center rounded-full bg-canvas">
                        <Bell className="size-5 text-subtle" aria-hidden />
                    </span>
                    <p className="text-sm font-bold text-ink">{emptyTitle}</p>
                    <p className="mt-1 text-xs font-medium text-subtle">
                        {emptyText}
                    </p>
                </div>
            )}

            <div className="shrink-0 pt-2">
                <Link
                    href={notificationsIndex()}
                    onClick={() => setOpen(false)}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-canvas px-4 py-3 text-[13px] font-bold text-ink transition-colors hover:bg-line/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    Lihat semua notifikasi
                    <ArrowRight className="size-4" aria-hidden />
                </Link>
            </div>
        </>
    );

    if (mounted && isMobile) {
        return (
            <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>{children}</SheetTrigger>
                <SheetContent
                    side="bottom"
                    showCloseButton={false}
                    className="flex max-h-[85vh] flex-col gap-1 overflow-hidden rounded-t-[28px] border-0 bg-white px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
                >
                    <div className="flex justify-center pb-3">
                        <span className="h-1.5 w-10 rounded-full bg-line" />
                    </div>
                    <SheetTitle className="sr-only">{ariaLabel}</SheetTitle>
                    <SheetDescription className="sr-only">
                        Daftar notifikasi terbaru
                    </SheetDescription>
                    {body}
                </SheetContent>
            </Sheet>
        );
    }

    return (
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className={desktopMenuClassName}
                style={desktopMenuStyle}
                sideOffset={10}
            >
                {body}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
