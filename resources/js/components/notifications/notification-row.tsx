import { Link, router } from '@inertiajs/react';
import {
    Bell,
    Package,
    ShoppingBag,
    Sparkles,
    Star,
    TriangleAlert,
    Wallet,
    X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { formatNotificationTimestamp } from '@/lib/formatNotificationTimestamp';
import { shortenOrderCodes } from '@/lib/order-code';
import { safeInternalHref } from '@/lib/url';
import { cn } from '@/lib/utils';
import { destroy as destroyNotification } from '@/routes/notifications';
import type { NotificationForDropdown } from '@/types/notifications';

type Visual = { icon: LucideIcon; background: string; color: string };

const NEUTRAL: Visual = { icon: Bell, background: '#F1F5F9', color: '#64748B' };

/** Icon chip per notification type, as in the SmeCart notification frames. */
const VISUALS: Record<string, Visual> = {
    order: { icon: ShoppingBag, background: '#E0E7FF', color: '#4F46E5' },
    stock: { icon: TriangleAlert, background: '#FEF3C7', color: '#B45309' },
    product: { icon: Package, background: '#DBEAFE', color: '#1D4ED8' },
    payment: { icon: Wallet, background: '#DCFCE7', color: '#15803D' },
    review: { icon: Star, background: '#F1F5F9', color: '#64748B' },
    promotion: { icon: Sparkles, background: '#F1F5F9', color: '#64748B' },
    system: NEUTRAL,
};

export function notificationVisual(type: string): Visual {
    return VISUALS[type] ?? NEUTRAL;
}

/**
 * One notification, sized for the bell panel ("panel") or the full
 * notifications page ("page"). Unread rows are tinted and marked read on
 * click; navigation always continues even if that request fails.
 */
export function NotificationRow({
    notification,
    size = 'panel',
    onNavigate,
}: {
    notification: NotificationForDropdown;
    size?: 'panel' | 'page';
    onNavigate?: () => void;
}) {
    const [navigating, setNavigating] = useState(false);
    const visual = notificationVisual(notification.type);
    const Icon = visual.icon;
    const unread = !notification.is_read;
    const href = safeInternalHref(notification.href, '/notifications');
    const isPage = size === 'page';

    const open = (event: React.MouseEvent) => {
        onNavigate?.();

        if (!unread || navigating) {
            return;
        }

        event.preventDefault();
        setNavigating(true);

        // POST /notifications/{key}/read has no route name, so derive it from
        // the named destroy route to keep the prefix in one place.
        router.post(
            `${destroyNotification(notification.key).url}/read`,
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setNavigating(false);
                    router.visit(href);
                },
            },
        );
    };

    const dismiss = (event: React.MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        router.delete(destroyNotification(notification.key).url, {
            preserveScroll: true,
            onError: () => toast.error('Notifikasi gagal dihapus.'),
        });
    };

    return (
        <div
            className={cn(
                'group relative flex w-full min-w-0 items-center overflow-hidden transition-colors',
                isPage
                    ? 'gap-4 rounded-[24px] px-5 py-4'
                    : 'gap-3 rounded-[20px] px-2.5 py-3',
                unread ? 'bg-[#F5F7FF]' : 'hover:bg-[#F8FAFC]',
            )}
        >
            <span
                className={cn(
                    'grid shrink-0 place-items-center rounded-full',
                    isPage ? 'size-11' : 'size-[38px]',
                )}
                style={{
                    backgroundColor: visual.background,
                    color: visual.color,
                }}
                aria-hidden
            >
                <Icon className={isPage ? 'size-[18px]' : 'size-4'} />
            </span>

            <Link
                href={href}
                onClick={open}
                className="min-w-0 flex-1 space-y-[3px] rounded-[12px] outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:ring-2 focus-visible:ring-brand"
            >
                <span
                    className={cn(
                        'block truncate text-ink',
                        isPage ? 'text-sm' : 'text-[13px]',
                        unread ? 'font-bold' : 'font-semibold',
                    )}
                >
                    {shortenOrderCodes(notification.title)}
                    {unread && (
                        <span className="sr-only top-0 left-0">
                            {' '}
                            (belum dibaca)
                        </span>
                    )}
                </span>
                {notification.description && (
                    <span
                        className={cn(
                            'block font-medium text-subtle',
                            isPage
                                ? 'line-clamp-2 text-[13px]'
                                : 'truncate text-xs',
                        )}
                    >
                        {shortenOrderCodes(notification.description)}
                    </span>
                )}
            </Link>

            <div
                className={cn(
                    'relative z-10 flex shrink-0 items-center',
                    isPage ? 'gap-2.5' : 'gap-2',
                )}
            >
                <span
                    className={cn(
                        'font-semibold whitespace-nowrap text-[#94A3B8]',
                        isPage ? 'text-xs' : 'text-[11px]',
                    )}
                >
                    {formatNotificationTimestamp(
                        notification.created_at ?? '',
                        {
                            compact: true,
                        },
                    )}
                </span>
                {(unread || isPage) && (
                    <span
                        className={cn(
                            'size-2 rounded-full',
                            unread ? 'bg-brand' : 'bg-transparent',
                        )}
                        aria-hidden
                    />
                )}
                <button
                    type="button"
                    onClick={dismiss}
                    className="grid size-7 place-items-center rounded-full text-subtle transition hover:bg-white hover:text-[#B91C1C] focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:hidden sm:group-focus-within:grid sm:group-hover:grid"
                    aria-label={`Hapus notifikasi ${notification.title}`}
                    title="Hapus"
                >
                    <X className="size-3.5" aria-hidden />
                </button>
            </div>
        </div>
    );
}
