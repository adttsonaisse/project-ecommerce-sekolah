import { Bell } from 'lucide-react';
import * as React from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type NotificationBellTriggerProps = {
    count: number;
    ariaLabel?: string;
    tone?: 'light' | 'dark';
    className?: string;
} & Omit<React.ComponentPropsWithoutRef<'button'>, 'children'>;

export const NotificationBellTrigger = React.forwardRef<
    HTMLButtonElement,
    NotificationBellTriggerProps
>(function NotificationBellTrigger(
    { count, ariaLabel = 'Notifikasi', tone = 'light', className, ...props },
    ref,
) {
    const displayCount = count > 99 ? '99+' : String(count);
    const hasUnread = count > 0;
    const isDark = tone === 'dark';

    return (
        <Button
            ref={ref}
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
                'relative size-11 shrink-0 rounded-full border border-transparent transition duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2',
                isDark
                    ? 'text-canvas/80 hover:bg-white/10 hover:text-white focus-visible:border-[#6366F1] focus-visible:ring-[#6366F1]/30 aria-expanded:bg-white/10 aria-expanded:text-[#6366F1]'
                    : 'text-subtle hover:bg-canvas hover:text-brand focus-visible:border-brand focus-visible:ring-brand/25 aria-expanded:bg-canvas aria-expanded:text-brand',
                className,
            )}
            aria-label={
                hasUnread
                    ? `${ariaLabel} (${displayCount} belum dibaca)`
                    : ariaLabel
            }
            {...props}
        >
            <Bell className="size-5" aria-hidden="true" />
            {hasUnread && (
                <span
                    className={cn(
                        'pointer-events-none absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] leading-none font-semibold text-white ring-2',
                        isDark ? 'ring-black/80' : 'ring-white',
                    )}
                    aria-hidden="true"
                >
                    {displayCount}
                </span>
            )}
        </Button>
    );
});

NotificationBellTrigger.displayName = 'NotificationBellTrigger';
