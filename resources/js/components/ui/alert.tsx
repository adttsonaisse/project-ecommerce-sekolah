import {
    BellIcon,
    CircleCheckIcon,
    CircleXIcon,
    InfoIcon,
    TriangleAlertIcon,
    XIcon,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Slot } from 'radix-ui';
import * as React from 'react';

import { cn } from '@/lib/utils';

/*
 * SmeCart.pen "Alert": one component, five tones, and a shape per place.
 * - inline: title, message and actions inside a page
 * - compact: one line next to what it is about
 * - banner: one line across the top of a page
 * The toast and dialog shapes live in ui/sonner.tsx and ui/modal-kit.tsx.
 */

export type AlertTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';

type AlertVariant = 'inline' | 'compact' | 'banner';

export const alertIcon: Record<AlertTone, LucideIcon> = {
    info: InfoIcon,
    success: CircleCheckIcon,
    warning: TriangleAlertIcon,
    danger: CircleXIcon,
    neutral: BellIcon,
};

const surface: Record<AlertTone, string> = {
    info: 'bg-tone-info-soft text-tone-info-ink',
    success: 'bg-tone-success-soft text-tone-success-ink',
    warning: 'bg-tone-warning-soft text-tone-warning-ink',
    danger: 'bg-tone-danger-soft text-tone-danger-ink',
    neutral: 'bg-white text-tone-neutral',
};

const solid: Record<AlertTone, string> = {
    info: 'bg-tone-info',
    success: 'bg-tone-success',
    warning: 'bg-tone-warning',
    danger: 'bg-tone-danger',
    neutral: 'bg-tone-neutral',
};

const iconColor: Record<AlertTone, string> = {
    info: 'text-tone-info',
    success: 'text-tone-success',
    warning: 'text-tone-warning',
    danger: 'text-tone-danger',
    neutral: 'text-tone-neutral',
};

/** Soft icon bubble, used by the dialog shape. */
export const alertBadgeClass: Record<AlertTone, string> = {
    info: 'bg-tone-info-soft text-tone-info',
    success: 'bg-tone-success-soft text-tone-success',
    warning: 'bg-tone-warning-soft text-tone-warning',
    danger: 'bg-tone-danger-soft text-tone-danger',
    neutral: 'bg-tone-neutral-soft text-tone-neutral',
};

const AlertContext = React.createContext<{
    tone: AlertTone;
    variant: AlertVariant;
}>({ tone: 'info', variant: 'inline' });

type AlertProps = Omit<React.ComponentProps<'div'>, 'title'> & {
    tone?: AlertTone;
    variant?: AlertVariant;
    /** Only the inline shape shows a title. */
    title?: React.ReactNode;
    /** One or two <AlertAction>. Inline and banner only. */
    actions?: React.ReactNode;
    /** Shows the close button. Inline and banner only. */
    onDismiss?: () => void;
};

export function Alert({
    tone = 'info',
    variant = 'inline',
    title,
    actions,
    onDismiss,
    role,
    className,
    children,
    ...props
}: AlertProps) {
    const Icon = alertIcon[tone];
    const shared = {
        'data-slot': 'alert',
        'data-tone': tone,
        role:
            role ??
            (variant === 'compact'
                ? undefined
                : tone === 'danger'
                  ? 'alert'
                  : 'status'),
        ...props,
    };

    if (variant === 'compact') {
        return (
            <div
                {...shared}
                className={cn(
                    'flex items-start gap-2.5 rounded-[12px] px-3.5 py-3 text-left text-[13px] leading-[1.45] font-semibold',
                    surface[tone],
                    className,
                )}
            >
                <Icon
                    className={cn('size-[18px] shrink-0', iconColor[tone])}
                    aria-hidden="true"
                />
                <div className="min-w-0 flex-1 break-words">{children}</div>
            </div>
        );
    }

    if (variant === 'banner') {
        return (
            <AlertContext.Provider value={{ tone, variant }}>
                <div
                    {...shared}
                    className={cn(
                        'flex min-h-[52px] items-center gap-2.5 rounded-[16px] py-2 pl-4 text-left text-[13px] leading-[1.45] font-bold text-white',
                        actions || onDismiss ? 'pr-2' : 'pr-4',
                        tone === 'neutral' ? 'bg-ink' : solid[tone],
                        className,
                    )}
                >
                    <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1 break-words">{children}</div>
                    {actions}
                    {onDismiss && (
                        <AlertDismiss
                            onClick={onDismiss}
                            className="hover:bg-white/15 focus-visible:ring-white"
                        />
                    )}
                </div>
            </AlertContext.Provider>
        );
    }

    return (
        <AlertContext.Provider value={{ tone, variant }}>
            <div
                {...shared}
                className={cn(
                    'flex items-start gap-3 rounded-[20px] py-4 pl-4 text-left',
                    onDismiss ? 'pr-3' : 'pr-4',
                    surface[tone],
                    className,
                )}
            >
                <span
                    className={cn(
                        'flex size-9 shrink-0 items-center justify-center rounded-full text-white',
                        solid[tone],
                    )}
                >
                    <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-3 self-center pt-0.5">
                    <div className="flex flex-col gap-1 break-words">
                        {title && (
                            <p className="text-[15px] leading-[1.45] font-bold">
                                {title}
                            </p>
                        )}
                        {children && (
                            <div className="text-[13px] leading-[1.45] font-medium">
                                {children}
                            </div>
                        )}
                    </div>
                    {actions && (
                        <div className="flex flex-wrap gap-1">{actions}</div>
                    )}
                </div>
                {onDismiss && (
                    <AlertDismiss
                        onClick={onDismiss}
                        className="hover:bg-ink/5 focus-visible:ring-current"
                    />
                )}
            </div>
        </AlertContext.Provider>
    );
}

/** Button inside an alert; use `asChild` around a <Link>. */
export function AlertAction({
    secondary = false,
    asChild = false,
    className,
    ...props
}: React.ComponentProps<'button'> & {
    secondary?: boolean;
    asChild?: boolean;
}) {
    const { tone, variant } = React.useContext(AlertContext);
    const Comp = asChild ? Slot.Root : 'button';

    return (
        <Comp
            {...(asChild ? {} : { type: 'button' as const })}
            data-slot="alert-action"
            className={cn(
                'inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full text-[13px] font-bold whitespace-nowrap transition-[background-color,opacity] outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-45',
                variant === 'banner'
                    ? 'bg-white/15 px-3.5 text-white hover:bg-white/25 focus-visible:ring-white'
                    : secondary
                      ? 'px-4 hover:bg-ink/5 focus-visible:ring-current'
                      : cn(
                            'px-4 text-white hover:opacity-90 focus-visible:ring-current focus-visible:ring-offset-2',
                            solid[tone],
                        ),
                className,
            )}
            {...props}
        />
    );
}

function AlertDismiss({
    className,
    ...props
}: React.ComponentProps<'button'>) {
    return (
        <button
            type="button"
            aria-label="Tutup pemberitahuan"
            className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2',
                className,
            )}
            {...props}
        >
            <XIcon className="size-[18px]" aria-hidden="true" />
        </button>
    );
}
