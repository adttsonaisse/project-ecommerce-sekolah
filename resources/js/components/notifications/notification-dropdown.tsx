import { Link, router } from '@inertiajs/react';
import { Bell, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { HeaderNotificationItem } from '@/components/notifications/header-notification-item';
import { NotificationEmptyState } from '@/components/notifications/NotificationEmptyState';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { index as notificationsIndex } from '@/routes/notifications';
import type { NotificationForDropdown } from '@/types/notifications';

const desktopMenuClassName =
    'flex w-[24rem] max-w-[calc(100vw-1.5rem)] max-h-[28rem] flex-col overflow-hidden rounded-[12px] border border-[#d2d2d7]/60 bg-white/95 p-0 shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-[20px] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]';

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

type FilterTab = 'all' | 'unread';

/**
 * Shared bell panel for every role (adaptive):
 * - desktop: anchored DropdownMenuContent
 * - mobile: bottom Sheet 85vh
 * Includes filter tabs Semua / Belum dibaca.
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
    const [filter, setFilter] = useState<FilterTab>('all');
    const [open, setOpen] = useState(false);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMounted(true);
    }, []);

    const filteredItems = useMemo(() => {
        if (filter === 'unread') {
            return items.filter((n) => !n.is_read);
        }

        return items;
    }, [items, filter]);

    const hasItems = filteredItems.length > 0;
    const hasAnyItems = items.length > 0;
    const displayUnread = unreadCount > 99 ? '99+' : String(unreadCount);

    // Route POST /notifications/mark-all-as-read tidak bernama sehingga tidak
    // punya helper Wayfinder - turunkan dari helper index agar prefix path
    // tetap mengikuti definisi route terpusat.
    const markAllAsReadUrl = `${notificationsIndex().url}/mark-all-as-read`;

    const markAllAsRead = (event: React.MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        router.post(markAllAsReadUrl, {}, { preserveScroll: true });
    };

    const header = (
        <div className="sticky top-0 z-10 flex flex-col gap-3 rounded-t-[inherit] border-b border-[#d2d2d7]/60 bg-white/85 px-4 py-3 backdrop-blur-[20px]">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base leading-6 font-semibold text-[#1d1d1f]">
                        {ariaLabel}
                    </h3>
                    {unreadCount > 0 ? (
                        <p className="mt-0.5 text-xs leading-4 text-[#6e6e73]">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="inline-flex items-center rounded-full bg-[#0071e3]/10 px-2 py-0.5 text-[11px] leading-none font-semibold text-[#0071e3]">
                                    {displayUnread}
                                </span>
                                <span>belum dibaca</span>
                            </span>
                        </p>
                    ) : hasAnyItems ? (
                        <p className="mt-0.5 text-xs leading-4 text-[#6e6e73]">
                            Semua sudah dibaca
                        </p>
                    ) : (
                        <p className="mt-0.5 text-xs leading-4 text-[#6e6e73]">
                            Kabar terbaru untuk Anda
                        </p>
                    )}
                </div>
                {unreadCount > 0 && (
                    <button
                        type="button"
                        onClick={markAllAsRead}
                        className="shrink-0 rounded-[980px] px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-[#0071e3] transition duration-200 hover:bg-[#0071e3]/10 focus-visible:ring-2 focus-visible:ring-[#0071e3]/45 focus-visible:ring-offset-2 focus-visible:outline-none"
                    >
                        Tandai semua dibaca
                    </button>
                )}
            </div>

            {hasAnyItems && (
                <div
                    role="tablist"
                    aria-label="Filter notifikasi"
                    className="inline-flex w-fit items-center gap-1 rounded-[980px] bg-[#f5f5f7] p-1"
                >
                    <button
                        role="tab"
                        aria-selected={filter === 'all'}
                        onClick={() => setFilter('all')}
                        className={
                            filter === 'all'
                                ? 'rounded-[980px] bg-white px-3 py-1.5 text-xs font-semibold text-[#1d1d1f] shadow-[0_1px_4px_rgba(0,0,0,0.08)] transition duration-200'
                                : 'rounded-[980px] px-3 py-1.5 text-xs font-medium text-[#6e6e73] transition duration-200 hover:text-[#1d1d1f]'
                        }
                    >
                        Semua
                        <span className="ml-1.5 text-[11px] text-[#6e6e73]">
                            {items.length}
                        </span>
                    </button>
                    <button
                        role="tab"
                        aria-selected={filter === 'unread'}
                        onClick={() => setFilter('unread')}
                        className={
                            filter === 'unread'
                                ? 'rounded-[980px] bg-[#0071e3] px-3 py-1.5 text-xs font-semibold text-white transition duration-200'
                                : 'rounded-[980px] px-3 py-1.5 text-xs font-medium text-[#6e6e73] transition duration-200 hover:text-[#1d1d1f]'
                        }
                    >
                        Belum dibaca
                        <span
                            className={
                                filter === 'unread'
                                    ? 'ml-1.5 text-[11px] text-white/80'
                                    : 'ml-1.5 text-[11px] text-[#6e6e73]'
                            }
                        >
                            {unreadCount}
                        </span>
                    </button>
                </div>
            )}
        </div>
    );

    const list = hasItems ? (
        <div className="flex-1 overflow-y-auto overscroll-contain">
            {filteredItems.map((notification) => (
                <HeaderNotificationItem
                    key={notification.key}
                    notification={notification}
                />
            ))}
        </div>
    ) : hasAnyItems && filter === 'unread' ? (
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
            <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-[#f5f5f7]">
                <Bell className="size-5 text-[#6e6e73]" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[#1d1d1f]">
                Tidak ada yang belum dibaca
            </p>
            <p className="mt-1 max-w-[28ch] text-xs leading-4 text-[#6e6e73]">
                Semua notifikasi sudah dibaca. Notifikasi baru akan muncul di
                sini.
            </p>
            <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-4 text-xs font-semibold text-[#0071e3] hover:underline"
            >
                Lihat semua
            </button>
        </div>
    ) : (
        <div className="flex flex-1 flex-col">
            <NotificationEmptyState
                title={emptyTitle}
                description={emptyText}
            />
        </div>
    );

    const footer = hasItems ? (
        <div className="sticky bottom-0 border-t border-[#d2d2d7]/60 bg-white/85 px-3 py-2.5 backdrop-blur-[20px]">
            <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-9 w-full rounded-[980px] text-sm font-semibold text-[#0071e3] hover:bg-[#0071e3]/10 hover:text-[#0071e3]"
            >
                <Link
                    href={notificationsIndex()}
                    onClick={() => setOpen(false)}
                >
                    Lihat semua notifikasi
                </Link>
            </Button>
        </div>
    ) : null;

    // SSR / initial mount fallback: render DropdownMenu to avoid hydration mismatch
    if (!mounted) {
        return (
            <DropdownMenu open={open} onOpenChange={setOpen}>
                <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
                <DropdownMenuContent
                    align="end"
                    className={desktopMenuClassName}
                    style={desktopMenuStyle}
                    sideOffset={8}
                >
                    {header}
                    {list}
                    {footer}
                </DropdownMenuContent>
            </DropdownMenu>
        );
    }

    // Mobile: bottom sheet 85vh
    if (isMobile) {
        return (
            <Sheet open={open} onOpenChange={setOpen}>
                <SheetTrigger asChild>{children}</SheetTrigger>
                <SheetContent
                    side="bottom"
                    showCloseButton={false}
                    className="flex h-[85vh] max-h-[85vh] flex-col gap-0 rounded-t-[12px] border border-[#d2d2d7]/60 bg-white/95 p-0 shadow-[0_-8px_30px_rgba(0,0,0,0.12)] backdrop-blur-[20px] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] [&>button]:hidden"
                    aria-label={ariaLabel}
                >
                    {/* Drag handle */}
                    <div className="flex justify-center pt-3 pb-2">
                        <span className="h-1.5 w-10 rounded-full bg-[#d2d2d7]" />
                    </div>

                    <SheetHeader className="sr-only">
                        <SheetTitle>{ariaLabel}</SheetTitle>
                    </SheetHeader>

                    {/* Header */}
                    <div className="shrink-0">
                        <div className="flex items-center justify-between gap-3 border-b border-[#d2d2d7]/60 bg-white/85 px-4 py-3 backdrop-blur-[20px]">
                            <div className="min-w-0 flex-1">
                                <h3 className="truncate text-base leading-6 font-semibold text-[#1d1d1f]">
                                    {ariaLabel}
                                </h3>
                                {unreadCount > 0 ? (
                                    <p className="mt-0.5 text-xs text-[#6e6e73]">
                                        <span className="inline-flex items-center gap-1.5">
                                            <span className="inline-flex items-center rounded-full bg-[#0071e3]/10 px-2 py-0.5 text-[11px] font-semibold text-[#0071e3]">
                                                {displayUnread}
                                            </span>
                                            belum dibaca
                                        </span>
                                    </p>
                                ) : hasAnyItems ? (
                                    <p className="mt-0.5 text-xs text-[#6e6e73]">
                                        Semua sudah dibaca
                                    </p>
                                ) : null}
                            </div>
                            <div className="flex items-center gap-2">
                                {unreadCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={markAllAsRead}
                                        className="min-h-11 shrink-0 rounded-[980px] px-2.5 text-xs font-semibold whitespace-nowrap text-[#0071e3] hover:bg-[#0071e3]/10"
                                    >
                                        Tandai semua dibaca
                                    </button>
                                )}
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    onClick={() => setOpen(false)}
                                    className="shrink-0 rounded-full text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]"
                                    aria-label="Tutup notifikasi"
                                >
                                    <X className="size-4" aria-hidden="true" />
                                </Button>
                            </div>
                        </div>
                        {hasAnyItems && (
                            <div className="border-b border-[#d2d2d7]/60 bg-white px-4 py-2.5">
                                <div
                                    role="tablist"
                                    aria-label="Filter notifikasi"
                                    className="inline-flex items-center gap-1 rounded-[980px] bg-[#f5f5f7] p-1"
                                >
                                    <button
                                        role="tab"
                                        aria-selected={filter === 'all'}
                                        onClick={() => setFilter('all')}
                                        className={
                                            filter === 'all'
                                                ? 'rounded-[980px] bg-white px-3 py-1.5 text-xs font-semibold text-[#1d1d1f] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                                                : 'rounded-[980px] px-3 py-1.5 text-xs font-medium text-[#6e6e73]'
                                        }
                                    >
                                        Semua
                                        <span className="ml-1.5 text-[11px] text-[#6e6e73]">
                                            {items.length}
                                        </span>
                                    </button>
                                    <button
                                        role="tab"
                                        aria-selected={filter === 'unread'}
                                        onClick={() => setFilter('unread')}
                                        className={
                                            filter === 'unread'
                                                ? 'rounded-[980px] bg-[#0071e3] px-3 py-1.5 text-xs font-semibold text-white'
                                                : 'rounded-[980px] px-3 py-1.5 text-xs font-medium text-[#6e6e73]'
                                        }
                                    >
                                        Belum dibaca
                                        <span
                                            className={
                                                filter === 'unread'
                                                    ? 'ml-1.5 text-[11px] text-white/80'
                                                    : 'ml-1.5 text-[11px] text-[#6e6e73]'
                                            }
                                        >
                                            {unreadCount}
                                        </span>
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* List */}
                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
                        {list}
                    </div>

                    {/* Footer */}
                    {footer}
                </SheetContent>
            </Sheet>
        );
    }

    // Desktop: anchored dropdown
    return (
        <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className={desktopMenuClassName}
                style={desktopMenuStyle}
                sideOffset={8}
            >
                {header}
                {list}
                {footer}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
