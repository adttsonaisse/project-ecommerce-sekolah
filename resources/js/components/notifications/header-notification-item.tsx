import { Link, router } from '@inertiajs/react';
import {
    Bell,
    Boxes,
    CreditCard,
    Gift,
    MessageSquare,
    Package,
    Settings,
    ShoppingCart,
    X,
} from 'lucide-react';
import { createElement, useState } from 'react';
import { toast } from 'sonner';

import { formatNotificationTimestamp } from '@/lib/formatNotificationTimestamp';
import { safeInternalHref } from '@/lib/url';
import { cn } from '@/lib/utils';
import { destroy as destroyNotification } from '@/routes/notifications';
import {
    NOTIFICATION_TYPE_CONFIG,
    NOTIFICATION_TYPE_STYLE,
} from '@/types/notification';
import type { NotificationForDropdown } from '@/types/notifications';

const typeIcons = {
    order: ShoppingCart,
    stock: Boxes,
    product: Package,
    review: MessageSquare,
    payment: CreditCard,
    system: Settings,
    promotion: Gift,
} as const;

function typeIcon(type: string) {
    return typeIcons[type as keyof typeof typeIcons] ?? Bell;
}

/**
 * One notification row inside the header bell dropdown. Mirrors the
 * /notifications page behaviour: unread items are marked read on click and
 * navigation always continues, even if the mark-as-read request fails.
 */
export function HeaderNotificationItem({
    notification,
}: {
    notification: NotificationForDropdown;
}) {
    const config =
        NOTIFICATION_TYPE_CONFIG[
            notification.type as keyof typeof NOTIFICATION_TYPE_CONFIG
        ];
    const style =
        NOTIFICATION_TYPE_STYLE[
            notification.type as keyof typeof NOTIFICATION_TYPE_STYLE
        ];
    const IconComponent = typeIcon(notification.type);
    const accent = config?.accentColor ?? '#64748B';
    const label = config?.label ?? 'Notifikasi';
    const iconBg = style?.iconBg ?? '#F1F5F9';
    const iconColor = style?.iconColor ?? accent;
    const safeHref = safeInternalHref(notification.href, '/notifications');
    const [navigating, setNavigating] = useState(false);

    const dismiss = (event: React.MouseEvent<HTMLButtonElement>) => {
        event.preventDefault();
        event.stopPropagation();

        router.delete(destroyNotification(notification.key).url, {
            preserveScroll: true,
            onError: () => toast.error('Notifikasi gagal dihapus.'),
        });
    };

    const handleClick = (event: React.MouseEvent) => {
        if (notification.is_read || navigating) {
            return; // plain anchor navigation
        }

        event.preventDefault();
        setNavigating(true);

        // Route POST /notifications/{key}/read tidak bernama sehingga tidak
        // punya helper Wayfinder - turunkan dari helper destroy agar prefix
        // path tetap mengikuti definisi route terpusat. Navigasi selalu
        // dilanjutkan via onFinish walau request tandai-dibaca gagal.
        const readUrl = `${destroyNotification(notification.key).url}/read`;

        router.post(
            readUrl,
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setNavigating(false);
                    router.visit(safeHref);
                },
            },
        );
    };

    return (
        <div
            className={cn(
                'group relative flex min-h-[72px] items-start gap-3 border-b border-[#d2d2d7]/40 px-4 py-3.5 transition duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] last:border-b-0 hover:bg-[#f5f5f7]',
                !notification.is_read && 'bg-[#0071e3]/5',
            )}
        >
            {/* Left accent bar (unread only) */}
            {!notification.is_read && (
                <span
                    className="absolute top-2 bottom-2 left-0 w-1 rounded-full"
                    style={{ backgroundColor: accent }}
                    aria-hidden="true"
                />
            )}

            {/* Icon bubble (20px icon, 36px bubble) */}
            <span
                className={cn(
                    'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full',
                    !notification.is_read
                        ? 'bg-[#0071e3]/10 text-[#0071e3]'
                        : 'bg-[#f5f5f7] text-[#6e6e73]',
                )}
                style={
                    !notification.is_read
                        ? {
                              backgroundColor: iconBg,
                              color: iconColor,
                          }
                        : undefined
                }
                aria-hidden="true"
            >
                {createElement(IconComponent, { className: 'size-5' })}
                {!notification.is_read && (
                    <span
                        className="absolute size-2 rounded-full ring-2 ring-white"
                        style={{
                            backgroundColor: accent,
                            top: '14px',
                            left: '30px',
                        }}
                        aria-hidden="true"
                    />
                )}
            </span>

            {/* Dismiss (always visible on mobile, hover on desktop) */}
            <button
                type="button"
                onClick={dismiss}
                className="absolute top-1.5 right-1.5 z-10 flex size-10 items-center justify-center rounded-full text-[#6e6e73] opacity-100 transition duration-200 hover:bg-white hover:text-[#c92a22] focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:ring-offset-2 sm:size-9 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                aria-label={`Hapus notifikasi ${notification.title}`}
                title="Hapus"
            >
                <X className="size-4" aria-hidden="true" />
            </button>

            <Link
                href={safeHref}
                onClick={handleClick}
                className="flex min-w-0 flex-1 flex-col items-start gap-1 rounded-[8px] pr-10 outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:ring-offset-2"
            >
                <span className="line-clamp-2 w-full text-sm leading-5">
                    <span
                        className={cn(
                            notification.is_read
                                ? 'font-normal text-[#1d1d1f]'
                                : 'font-semibold text-[#1d1d1f]',
                        )}
                    >
                        {notification.title}
                    </span>
                    {!notification.is_read && (
                        <span className="ml-1.5 inline-flex items-center rounded-full bg-[#0071e3] px-1.5 py-0.5 text-[11px] leading-none font-semibold text-white">
                            Baru
                        </span>
                    )}
                </span>
                {notification.description && (
                    <span className="line-clamp-2 w-full text-sm leading-5 text-[#6e6e73]">
                        {notification.description}
                    </span>
                )}
                <span className="flex w-full items-center gap-1.5 pt-0.5 text-xs leading-none">
                    <span
                        className={cn(
                            'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] leading-none font-medium',
                            !notification.is_read
                                ? 'bg-[#0071e3]/10 text-[#0071e3]'
                                : 'bg-[#f5f5f7] text-[#6e6e73]',
                        )}
                    >
                        {label}
                    </span>
                    {!notification.is_read && (
                        <span className="text-[11px] font-semibold text-[#0071e3]">
                            · belum dibaca
                        </span>
                    )}
                    <span className="ml-auto shrink-0 text-xs text-[#6e6e73]">
                        {formatNotificationTimestamp(
                            notification.created_at ?? '',
                            { compact: true },
                        )}
                    </span>
                </span>
            </Link>
        </div>
    );
}
