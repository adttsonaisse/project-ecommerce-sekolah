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
import { formatNotificationTimestamp } from '@/lib/formatNotificationTimestamp';
import { safeInternalHref } from '@/lib/url';
import { cn } from '@/lib/utils';
import { destroy as destroyNotification } from '@/routes/notifications';
import {
    NOTIFICATION_TYPE_CONFIG,
    NOTIFICATION_TYPE_STYLE,
} from '@/types/notification';
import type { Notification } from '@/types/notifications';

interface NotificationItemProps {
    notification: Notification;
    onClick?: () => void;
    onMarkAsRead?: (key: string) => void;
    onDismiss?: (key: string) => void;
    showActions?: boolean;
}

const typeIcons = {
    order: ShoppingCart,
    stock: Boxes,
    product: Package,
    review: MessageSquare,
    payment: CreditCard,
    system: Settings,
    promotion: Gift,
} as const;

export function NotificationItem({
    notification,
    onMarkAsRead,
    onDismiss,
    showActions = true,
}: NotificationItemProps) {
    const configType =
        notification.type as keyof typeof NOTIFICATION_TYPE_CONFIG;
    const config =
        NOTIFICATION_TYPE_CONFIG[configType] ?? NOTIFICATION_TYPE_CONFIG.system;
    const style =
        NOTIFICATION_TYPE_STYLE[
            notification.type as keyof typeof NOTIFICATION_TYPE_STYLE
        ] ?? NOTIFICATION_TYPE_STYLE.system;
    const IconComponent =
        typeIcons[notification.type as keyof typeof typeIcons] ?? Bell;
    const safeHref = safeInternalHref(notification.href, '/notifications');
    const [navigating, setNavigating] = useState(false);

    const handleDismissClick = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (onDismiss) {
            onDismiss(notification.key);
        }
    };

    const handleClick = (e: React.MouseEvent) => {
        if (notification.is_read || !onMarkAsRead || navigating) {
            return;
        }

        e.preventDefault();
        setNavigating(true);

        const readUrl = `${destroyNotification(notification.key).url}/read`;

        router.post(
            readUrl,
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    onMarkAsRead(notification.key);
                    router.visit(safeHref);
                },
                onError: () => {
                    router.visit(safeHref);
                },
                onFinish: () => {
                    setNavigating(false);
                },
            },
        );
    };

    return (
        <div
            className={cn(
                'group relative flex items-start gap-3 rounded-[12px] p-4 transition-colors',
                notification.is_read
                    ? 'bg-[#f5f5f7] hover:bg-[#e8e8ed]/70'
                    : 'border-l-4 border-l-[#0071e3] bg-[#f5f5f7] hover:bg-[#e8e8ed]/70',
            )}
        >
            <span
                className="flex size-10 shrink-0 items-center justify-center rounded-[12px]"
                style={{
                    backgroundColor: style.iconBg,
                    color: style.iconColor,
                }}
                aria-hidden="true"
            >
                {createElement(IconComponent, { className: 'size-5' })}
            </span>

            <Link
                href={safeHref}
                onClick={handleClick}
                className="min-w-0 flex-1 rounded-[8px] pr-10 focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none"
            >
                <div className="flex flex-wrap items-center gap-2">
                    <span
                        className={cn(
                            'text-sm leading-snug break-words sm:text-base',
                            notification.is_read
                                ? 'font-medium text-[#1d1d1f]'
                                : 'font-semibold text-[#1d1d1f]',
                        )}
                    >
                        {notification.title}
                    </span>
                    {!notification.is_read && (
                        <span className="rounded-full bg-[#0071e3] px-2 py-0.5 text-[11px] font-semibold text-white">
                            Baru
                        </span>
                    )}
                </div>

                {notification.description && (
                    <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#6e6e73]">
                        {notification.description}
                    </p>
                )}

                <div className="mt-2 flex items-center gap-2 text-xs text-[#6e6e73]">
                    <span className="font-medium">{config.label}</span>
                    <span aria-hidden="true">·</span>
                    <time dateTime={notification.created_at}>
                        {formatNotificationTimestamp(notification.created_at)}
                    </time>
                </div>
            </Link>

            {showActions && onDismiss && (
                <button
                    type="button"
                    onClick={handleDismissClick}
                    className="absolute top-2.5 right-2.5 flex size-11 items-center justify-center rounded-[8px] text-[#6e6e73] transition-colors hover:bg-white hover:text-[#c92a22] focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[#0071e3] focus-visible:outline-none sm:size-9 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                    aria-label={`Hapus notifikasi: ${notification.title}`}
                    title="Hapus notifikasi"
                >
                    <X className="size-4" aria-hidden="true" />
                </button>
            )}
        </div>
    );
}
