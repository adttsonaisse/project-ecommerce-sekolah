import { CheckIcon, MinusIcon, PlusIcon, XIcon } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import * as React from 'react';

import { Alert, alertBadgeClass, alertIcon } from '@/components/ui/alert';
import type { AlertTone } from '@/components/ui/alert';
import { cn } from '@/lib/utils';

/*
 * Shared look for every popup in SmeCart (SmeCart.pen "Action Views"):
 * a 480px card on desktop, a floating 520px drawer for longer forms,
 * and a bottom sheet with a grabber on phones. Short yes/no questions use the
 * "alert" variant instead (SmeCart.pen "Alert / dialog").
 */

export type ModalVariant = 'modal' | 'drawer' | 'alert';

/** Lets the title, head and footer follow the popup they sit in. */
export const ModalVariantContext = React.createContext<ModalVariant>('modal');

export const useModalVariant = () => React.useContext(ModalVariantContext);

export const modalOverlayClass =
    'fixed inset-0 isolate z-50 bg-ink/50 duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0';

const modalFieldSkin =
    '[&_[data-slot=input]]:rounded-full [&_[data-slot=input]]:border-line [&_[data-slot=input]]:bg-white [&_[data-slot=input]]:text-[13px] [&_[data-slot=textarea]]:rounded-[20px] [&_[data-slot=textarea]]:border-line [&_[data-slot=textarea]]:bg-white [&_[data-slot=textarea]]:text-[13px] [&_[data-slot=select-trigger]]:rounded-full [&_[data-slot=select-trigger]]:border-line [&_[data-slot=select-trigger]]:bg-white [&_[data-slot=select-trigger]]:text-[13px] [&_[data-slot=label]]:text-xs [&_[data-slot=label]]:font-bold [&_[data-slot=label]]:text-subtle';

export function modalPanelClass(variant: ModalVariant = 'modal') {
    if (variant === 'alert') {
        return cn(
            'fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 flex-col gap-5 overflow-y-auto overscroll-contain rounded-[28px] bg-white p-6 text-sm text-ink shadow-[0_8px_24px_rgba(15,23,42,0.1)] outline-none duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
            modalFieldSkin,
        );
    }

    return cn(
        // Desktop look first (pages can override it with plain classes such as `p-0`)…
        'fixed z-50 flex flex-col gap-5 overflow-y-auto overscroll-contain rounded-[32px] bg-white p-7 text-sm text-ink outline-none duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
        variant === 'drawer'
            ? 'top-4 right-4 bottom-4 w-[calc(100%-2rem)] max-w-[520px] shadow-[-12px_0_48px_rgba(15,23,42,0.25)] sm:data-open:slide-in-from-right-10 sm:data-closed:slide-out-to-right-10'
            : 'top-1/2 left-1/2 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[480px] -translate-x-1/2 -translate-y-1/2 shadow-[0_24px_60px_rgba(15,23,42,0.25)] sm:data-open:zoom-in-95 sm:data-closed:zoom-out-95',
        // …then every popup becomes a bottom sheet with a grabber on phones.
        'max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:left-0 max-sm:max-h-[92dvh] max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:gap-4 max-sm:rounded-t-[28px] max-sm:rounded-b-none max-sm:px-5 max-sm:pt-2.5 max-sm:pb-[max(34px,env(safe-area-inset-bottom))] max-sm:shadow-[0_-8px_32px_rgba(15,23,42,0.2)] max-sm:data-open:slide-in-from-bottom-10 max-sm:data-closed:slide-out-to-bottom-10',
        modalFieldSkin,
    );
}

export const modalTitleClass =
    'font-heading text-[17px] leading-tight font-extrabold tracking-[-0.02em] text-ink sm:text-xl';

export const modalDescriptionClass = 'text-xs leading-5 font-medium text-subtle';

export const modalActionsClass = cn(
    'mt-auto flex flex-row flex-wrap items-center justify-end gap-2 border-t border-line pt-3 sm:pt-4',
    '[&>a]:h-10 [&>button]:h-10 [&>a]:px-[18px] [&>button]:px-[18px] [&>a]:text-[13px] [&>button]:text-[13px]',
    'max-sm:[&>a]:h-11 max-sm:[&>button]:h-11 max-sm:[&>a]:flex-1 max-sm:[&>button]:flex-1',
    // Primary actions in popups are ink, not brand (SmeCart.pen "View Actions").
    '[&>[data-variant=default]]:bg-ink [&>[data-variant=default]]:hover:bg-ink/90',
);

export const alertTitleClass =
    'font-heading text-xl leading-[1.45] font-extrabold tracking-normal text-ink';

export const alertDescriptionClass =
    'text-sm leading-[1.45] font-medium text-subtle';

export const alertActionsClass = cn(
    'mt-auto flex flex-row gap-2.5',
    '[&>a]:h-auto [&>a]:min-h-11 [&>a]:min-w-0 [&>a]:flex-1 [&>a]:basis-0 [&>a]:px-3 [&>a]:text-[13px] [&>a]:whitespace-normal sm:[&>a]:px-4',
    '[&>button]:h-auto [&>button]:min-h-11 [&>button]:min-w-0 [&>button]:flex-1 [&>button]:basis-0 [&>button]:px-3 [&>button]:text-[13px] [&>button]:whitespace-normal sm:[&>button]:px-4',
    '[&>[data-variant=outline]]:border-transparent [&>[data-variant=outline]]:bg-canvas [&>[data-variant=outline]]:hover:bg-line',
);

export function ModalGrabber() {
    return (
        <div
            aria-hidden
            data-slot="modal-grabber"
            className="mx-auto h-[5px] w-10 shrink-0 rounded-full bg-[#CBD5E1] sm:hidden"
        />
    );
}

export const ModalCloseButton = React.forwardRef<
    HTMLButtonElement,
    React.ComponentProps<'button'>
>(function ModalCloseButton({ className, ...props }, ref) {
    return (
        <button
            ref={ref}
            type="button"
            className={cn(
                'absolute top-[35px] right-5 flex size-8 items-center justify-center rounded-full bg-canvas text-ink transition-colors outline-none hover:bg-line focus-visible:ring-2 focus-visible:ring-brand/35 sm:top-8 sm:right-7 sm:size-9',
                className,
            )}
            {...props}
        >
            <XIcon className="size-3.5 sm:size-4" />
            <span className="sr-only">Tutup</span>
        </button>
    );
});

export type ModalTone = 'brand' | 'danger' | 'warning' | 'success' | 'neutral';

const headTone: Record<ModalTone, string> = {
    brand: 'bg-brand-soft text-brand',
    danger: 'bg-[#FEE2E2] text-[#991B1B]',
    warning: 'bg-[#FEF3C7] text-[#92400E]',
    success: 'bg-[#DCFCE7] text-[#166534]',
    neutral: 'bg-canvas text-ink',
};

/** Icon bubble + title/subtitle row at the top of every popup. Put DialogTitle/DialogDescription inside. */
export function ModalHead({
    icon: Icon,
    tone = 'brand',
    aside,
    className,
    children,
}: {
    icon?: LucideIcon;
    tone?: ModalTone;
    aside?: React.ReactNode;
    className?: string;
    children: React.ReactNode;
}) {
    const variant = useModalVariant();

    // In a yes/no popup the tone picks the icon, and it sits above the question.
    if (variant === 'alert') {
        const alertTone: AlertTone = tone === 'brand' ? 'info' : tone;
        const AlertIcon = alertIcon[alertTone];

        return (
            <div
                data-slot="modal-head"
                className={cn('flex flex-col gap-5', className)}
            >
                <span
                    className={cn(
                        'flex size-14 shrink-0 items-center justify-center rounded-full',
                        alertBadgeClass[alertTone],
                    )}
                >
                    <AlertIcon className="size-[26px]" aria-hidden="true" />
                </span>
                <div className="flex min-w-0 flex-col gap-1.5">{children}</div>
            </div>
        );
    }

    return (
        <div
            data-slot="modal-head"
            className={cn('flex items-center gap-3 pr-11 sm:gap-3.5', className)}
        >
            <span
                className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-full sm:size-11',
                    headTone[tone],
                )}
            >
                {Icon && <Icon className="size-[18px] sm:size-5" />}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                {children}
            </div>
            {aside}
        </div>
    );
}

export function ModalFieldLabel({
    className,
    ...props
}: React.ComponentProps<'label'>) {
    return (
        <label
            className={cn('text-xs font-bold text-subtle', className)}
            {...props}
        />
    );
}

export function ModalField({
    label,
    htmlFor,
    className,
    children,
}: {
    label: React.ReactNode;
    htmlFor?: string;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div className={cn('flex flex-col gap-1.5', className)}>
            <ModalFieldLabel htmlFor={htmlFor}>{label}</ModalFieldLabel>
            {children}
        </div>
    );
}

/** Radio-card group: label + stacked (or `columns`) choices. */
export function ModalChoices({
    label,
    columns,
    className,
    children,
}: {
    label?: React.ReactNode;
    columns?: 2 | 3;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <fieldset className={cn('flex min-w-0 flex-col gap-2', className)}>
            {label && (
                <legend className="mb-2 text-xs font-bold text-subtle">
                    {label}
                </legend>
            )}
            <div
                className={cn(
                    'grid gap-2',
                    columns === 2 && 'sm:grid-cols-2',
                    columns === 3 && 'sm:grid-cols-3',
                )}
            >
                {children}
            </div>
        </fieldset>
    );
}

export function ModalChoice({
    name,
    value,
    checked,
    onChange,
    title,
    description,
    icon: Icon,
    disabled,
}: {
    name: string;
    value: string;
    checked: boolean;
    onChange: (value: string) => void;
    title: React.ReactNode;
    description?: React.ReactNode;
    icon?: LucideIcon;
    disabled?: boolean;
}) {
    return (
        <label
            className={cn(
                'flex min-w-0 cursor-pointer items-center gap-2.5 rounded-[18px] border px-3.5 py-3 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand/35',
                checked
                    ? 'border-brand bg-brand-soft'
                    : 'border-line bg-white hover:bg-canvas',
                disabled && 'pointer-events-none opacity-50',
            )}
        >
            <input
                type="radio"
                name={name}
                value={value}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(value)}
                className="sr-only"
            />
            {Icon ? (
                <Icon
                    className={cn(
                        'size-[18px] shrink-0',
                        checked ? 'text-brand' : 'text-subtle',
                    )}
                />
            ) : (
                <span
                    aria-hidden
                    className={cn(
                        'size-[18px] shrink-0 rounded-full bg-white',
                        checked
                            ? 'border-[5px] border-brand'
                            : 'border border-line',
                    )}
                />
            )}
            <span className="flex min-w-0 flex-1 flex-col gap-px">
                <span
                    className={cn(
                        'text-[13px] leading-5 font-bold',
                        checked ? 'text-brand' : 'text-ink',
                    )}
                >
                    {title}
                </span>
                {description && (
                    <span className="text-[11px] leading-4 font-medium text-subtle">
                        {description}
                    </span>
                )}
            </span>
        </label>
    );
}

/** One-line note inside a popup. */
export function ModalNotice({
    tone = 'warning',
    className,
    children,
}: {
    tone?: AlertTone;
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <Alert variant="compact" tone={tone} className={className}>
            {children}
        </Alert>
    );
}

export function ModalSummary({
    rows,
    className,
}: {
    rows: {
        label: React.ReactNode;
        value: React.ReactNode;
        strong?: boolean;
        valueClassName?: string;
    }[];
    className?: string;
}) {
    return (
        <dl
            className={cn(
                'divide-y divide-line rounded-[20px] bg-canvas px-4 py-1',
                className,
            )}
        >
            {rows.map((row, index) => (
                <div
                    key={index}
                    className="flex items-center justify-between gap-3 py-[11px] text-xs"
                >
                    <dt
                        className={cn(
                            row.strong
                                ? 'font-bold text-ink'
                                : 'font-medium text-subtle',
                        )}
                    >
                        {row.label}
                    </dt>
                    <dd
                        className={cn(
                            'text-right font-extrabold text-ink tabular-nums',
                            row.valueClassName,
                        )}
                    >
                        {row.value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export const OTHER_REASON = 'Lainnya';

/** Turns a picked reason plus an optional free-text message into one string for the backend. */
export function joinReason(reason: string, message: string): string {
    const note = message.trim();

    if (reason === OTHER_REASON || reason === '') {
        return note;
    }

    return note ? `${reason}. ${note}` : reason;
}

/** Preset reasons as radio cards, plus an optional message box ("Pesan untuk …"). */
export function ModalReason({
    name,
    label,
    reasons,
    reason,
    onReason,
    message,
    onMessage,
    messageLabel,
    messagePlaceholder,
    maxLength = 1000,
    error,
}: {
    name: string;
    label: React.ReactNode;
    reasons: string[];
    reason: string;
    onReason: (value: string) => void;
    message?: string;
    onMessage?: (value: string) => void;
    messageLabel?: React.ReactNode;
    messagePlaceholder?: string;
    maxLength?: number;
    error?: string;
}) {
    const messageId = React.useId();

    return (
        <>
            <ModalChoices label={label}>
                {reasons.map((item) => (
                    <ModalChoice
                        key={item}
                        name={name}
                        value={item}
                        checked={reason === item}
                        onChange={onReason}
                        title={item}
                    />
                ))}
            </ModalChoices>
            {onMessage && (
                <ModalField label={messageLabel} htmlFor={messageId}>
                    <textarea
                        id={messageId}
                        data-slot="textarea"
                        value={message}
                        maxLength={maxLength}
                        rows={3}
                        placeholder={messagePlaceholder}
                        onChange={(event) => onMessage(event.target.value)}
                        aria-invalid={error ? true : undefined}
                        className="min-h-[72px] w-full resize-none rounded-[20px] border border-line bg-white px-4 py-3 text-[13px] leading-5 font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:border-danger"
                    />
                </ModalField>
            )}
            {error && (
                <p role="alert" className="text-xs font-semibold text-danger">
                    {error}
                </p>
            )}
        </>
    );
}

/** "ACCEPTED / NOT ACCEPTED" style rule list used in the rules drawers. */
export function ModalRuleSection({
    title,
    rules,
    tone = 'allowed',
}: {
    title: React.ReactNode;
    rules: React.ReactNode[];
    tone?: 'allowed' | 'blocked';
}) {
    const Mark = tone === 'allowed' ? CheckIcon : XIcon;

    return (
        <section className="flex flex-col gap-2.5">
            <h3 className="text-xs font-bold tracking-wide text-subtle uppercase">
                {title}
            </h3>
            <ul className="flex flex-col gap-2.5">
                {rules.map((rule, index) => (
                    <li
                        key={index}
                        className="flex items-start gap-2.5 text-[13px] leading-5 font-medium text-ink"
                    >
                        <span
                            aria-hidden
                            className={cn(
                                'flex size-5 shrink-0 items-center justify-center rounded-full',
                                tone === 'allowed'
                                    ? 'bg-[#DCFCE7] text-[#166534]'
                                    : 'bg-[#FEE2E2] text-[#991B1B]',
                            )}
                        >
                            <Mark className="size-3" />
                        </span>
                        <span className="min-w-0 flex-1">{rule}</span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** Pill stepper (− 2 +) used for quantities inside popups. */
export function ModalStepper({
    value,
    onChange,
    min = 1,
    max = 1000,
    disabled,
    label = 'Jumlah',
    editable = false,
    className,
}: {
    value: number;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    disabled?: boolean;
    label?: string;
    /** Lets people type the number, for large quantities. */
    editable?: boolean;
    className?: string;
}) {
    const button =
        'flex size-[30px] shrink-0 items-center justify-center rounded-full bg-canvas text-ink outline-none transition-opacity hover:bg-line focus-visible:ring-2 focus-visible:ring-brand/35 disabled:opacity-40';

    return (
        <div
            role="group"
            aria-label={label}
            className={cn(
                'flex shrink-0 items-center gap-1 rounded-full border border-line bg-white p-[3px]',
                className,
            )}
        >
            <button
                type="button"
                aria-label={`Kurangi ${label.toLowerCase()}`}
                disabled={disabled || value <= min}
                onClick={() => onChange(Math.max(min, value - 1))}
                className={button}
            >
                <MinusIcon className="size-3.5" />
            </button>
            {editable ? (
                <input
                    inputMode="numeric"
                    aria-label={label}
                    value={value}
                    disabled={disabled}
                    onChange={(event) => {
                        const next = Number(
                            event.target.value.replace(/\D/g, ''),
                        );

                        onChange(Math.min(max, Math.max(min, next)));
                    }}
                    className="w-11 bg-transparent text-center text-[13px] font-extrabold text-ink tabular-nums outline-none"
                />
            ) : (
                <span
                    aria-live="polite"
                    className="min-w-7 text-center text-[13px] font-extrabold text-ink tabular-nums"
                >
                    {value}
                </span>
            )}
            <button
                type="button"
                aria-label={`Tambah ${label.toLowerCase()}`}
                disabled={disabled || value >= max}
                onClick={() => onChange(Math.min(max, value + 1))}
                className={button}
            >
                <PlusIcon className="size-3.5" />
            </button>
        </div>
    );
}

/** Small option pill ("Iced / Hot"). */
export function ModalPill({
    selected,
    tone = 'brand',
    className,
    ...props
}: React.ComponentProps<'button'> & {
    selected: boolean;
    /** "ink" is the filled pill used for roles and durations. */
    tone?: 'brand' | 'ink';
}) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/35 disabled:pointer-events-none disabled:opacity-50',
                tone === 'brand'
                    ? selected
                        ? 'border border-brand bg-brand-soft font-bold text-brand'
                        : 'border border-line bg-white font-medium text-ink hover:bg-canvas'
                    : selected
                      ? 'bg-ink font-bold text-white'
                      : 'bg-canvas font-bold text-ink hover:bg-line',
                className,
            )}
            {...props}
        />
    );
}

/** Checkbox row ("Include" lists in the export popups). */
export function ModalCheck({
    checked,
    onChange,
    disabled,
    children,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    disabled?: boolean;
    children: React.ReactNode;
}) {
    return (
        <label
            className={cn(
                'flex min-w-0 cursor-pointer items-center gap-2 text-xs font-semibold text-ink',
                disabled && 'pointer-events-none opacity-50',
            )}
        >
            <input
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={(event) => onChange(event.target.checked)}
                className="peer sr-only"
            />
            <span
                aria-hidden
                className={cn(
                    'flex size-[18px] shrink-0 items-center justify-center rounded-[5px] peer-focus-visible:ring-2 peer-focus-visible:ring-brand/35',
                    checked
                        ? 'bg-brand text-white'
                        : 'border border-line bg-white',
                )}
            >
                {checked && <CheckIcon className="size-3" strokeWidth={3} />}
            </span>
            <span className="min-w-0 flex-1">{children}</span>
        </label>
    );
}

/** Small-caps-free label above a group that is not a single form control. */
export function ModalGroup({
    label,
    className,
    children,
}: {
    label: React.ReactNode;
    className?: string;
    children: React.ReactNode;
}) {
    const id = React.useId();

    return (
        <div
            role="group"
            aria-labelledby={id}
            className={cn('flex min-w-0 flex-col gap-2', className)}
        >
            <span id={id} className="text-xs font-bold text-subtle">
                {label}
            </span>
            {children}
        </div>
    );
}

/** Plain text, date, and time fields inside popups. */
export const modalInputClass =
    'h-11 w-full min-w-0 rounded-full border border-line bg-white px-4 text-[13px] font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20 disabled:opacity-50';

export const modalTextareaClass =
    'min-h-[72px] w-full resize-none rounded-[20px] border border-line bg-white px-4 py-3 text-[13px] leading-5 font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20';

/** 40px switch. */
export function ModalSwitch({
    checked,
    onChange,
    label,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: string;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={() => onChange(!checked)}
            className={cn(
                'inline-flex h-6 w-10 shrink-0 items-center rounded-full p-1 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/35',
                checked ? 'justify-end bg-brand' : 'justify-start bg-[#CBD5E1]',
            )}
        >
            <span className="size-4 rounded-full bg-white" />
        </button>
    );
}

/** Title, explanation, and a switch, as in the "Access" box. */
export function ModalToggle({
    title,
    description,
    checked,
    onChange,
}: {
    title: string;
    description?: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    return (
        <div className="flex items-center gap-3 py-1.5">
            <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold text-ink">{title}</p>
                {description && (
                    <p className="text-[11px] font-medium text-subtle">
                        {description}
                    </p>
                )}
            </div>
            <ModalSwitch checked={checked} onChange={onChange} label={title} />
        </div>
    );
}
