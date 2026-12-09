import type { InertiaLinkProps } from '@inertiajs/react';
import { Link } from '@inertiajs/react';
import { ArrowLeft, ImagePlus } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import InputError from '@/components/input-error';
import { cn } from '@/lib/utils';

/**
 * Building blocks of the seller product form (SmeCart "Add Product" frame):
 * white 32px cards on the canvas, pill inputs on #F8FAFC with a hairline
 * border, a header that carries the form actions, and a side column with
 * the photo and availability switches.
 */

export const pillInputClass =
    'h-11 rounded-full border-[#E2E8F0] bg-[#F8FAFC] px-4 text-[13px] font-medium md:text-[13px]';

export const pillTextareaClass =
    'min-h-24 rounded-[20px] border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-[13px] leading-6 font-medium md:text-[13px]';

/** Select trigger in the same pill shape as the inputs. */
export const pillSelectClass =
    'h-11 w-full rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-[13px] font-medium';

/** Header action pills: white on the canvas, ink for the main action. */
export const headerActionClass =
    'inline-flex h-10 items-center justify-center gap-2 rounded-full px-[18px] text-[13px] font-bold transition-opacity hover:opacity-85 focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60';

export function ProductFormHeader({
    backHref,
    title,
    subtitle,
    badge,
    actions,
}: {
    backHref: NonNullable<InertiaLinkProps['href']>;
    title: string;
    subtitle: string;
    badge?: ReactNode;
    actions: ReactNode;
}) {
    return (
        <header className="flex flex-col gap-4 lg:flex-row lg:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
                <Link
                    href={backHref}
                    aria-label="Kembali ke daftar produk"
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-ink transition-colors hover:bg-white/70 focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none"
                >
                    <ArrowLeft className="size-[18px]" aria-hidden="true" />
                </Link>
                <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-2xl leading-tight font-extrabold text-ink sm:text-[26px]">
                            {title}
                        </h1>
                        {badge}
                    </div>
                    <p className="truncate text-sm font-medium text-subtle">
                        {subtitle}
                    </p>
                </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">{actions}</div>
        </header>
    );
}

export function ProductFormCard({
    title,
    hint,
    children,
    className,
}: {
    title: string;
    hint?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <section
            className={cn(
                'space-y-3.5 rounded-[32px] bg-white px-5 py-5 sm:px-6',
                className,
            )}
        >
            <div className="space-y-0.5">
                <h2 className="text-base font-bold text-ink">{title}</h2>
                {hint && (
                    <p className="text-xs font-medium text-subtle">{hint}</p>
                )}
            </div>
            {children}
        </section>
    );
}

export function ProductFormField({
    label,
    htmlFor,
    required = false,
    hint,
    error,
    errorId,
    children,
    className,
}: {
    label: string;
    htmlFor?: string;
    required?: boolean;
    hint?: ReactNode;
    error?: string;
    errorId?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('grid content-start gap-2', className)}>
            <label htmlFor={htmlFor} className="text-xs font-bold text-ink">
                {label}
                {required && (
                    <span aria-hidden="true" className="text-ink">
                        {' '}
                        *
                    </span>
                )}
            </label>
            {children}
            {hint && (
                <p className="text-[11px] font-medium text-subtle">{hint}</p>
            )}
            <InputError id={errorId} message={error} />
        </div>
    );
}

/**
 * Pill input with a muted prefix ("Rp") or suffix ("pcs") inside it.
 */
export function AffixInput({
    prefix,
    suffix,
    className,
    ...props
}: ComponentProps<'input'> & { prefix?: string; suffix?: string }) {
    return (
        <div className="relative">
            {prefix && (
                <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-[13px] font-bold text-subtle">
                    {prefix}
                </span>
            )}
            <input
                className={cn(
                    'h-11 w-full min-w-0 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-[13px] font-medium text-ink tabular-nums transition-[border-color,box-shadow,background-color] outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:bg-white focus-visible:ring-3 focus-visible:ring-brand/20 aria-invalid:border-danger aria-invalid:ring-3 aria-invalid:ring-danger/20',
                    prefix && 'pl-11',
                    suffix && 'pr-12',
                    className,
                )}
                {...props}
            />
            {suffix && (
                <span className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-[13px] font-semibold text-subtle">
                    {suffix}
                </span>
            )}
        </div>
    );
}

/**
 * A read-only value in the shape of an input, for settings the system
 * decides (stock handled in Inventori, price set per variant).
 */
export function ProductFormNote({ children }: { children: ReactNode }) {
    return (
        <p className="flex min-h-11 items-center rounded-full bg-canvas px-4 text-[13px] font-medium text-subtle">
            {children}
        </p>
    );
}

export function ProductToggleRow({
    id,
    label,
    hint,
    checked,
    onCheckedChange,
    disabled = false,
}: {
    id: string;
    label: string;
    hint: string;
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    disabled?: boolean;
}) {
    return (
        <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
                <label
                    htmlFor={id}
                    className="block text-[13px] font-bold text-ink"
                >
                    {label}
                </label>
                <p
                    id={`${id}-hint`}
                    className="text-xs font-medium text-subtle"
                >
                    {hint}
                </p>
            </div>
            <button
                id={id}
                type="button"
                role="switch"
                aria-checked={checked}
                aria-describedby={`${id}-hint`}
                disabled={disabled}
                onClick={() => onCheckedChange(!checked)}
                className={cn(
                    'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full p-[3px] transition-colors focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
                    checked ? 'bg-brand' : 'bg-[#E2E8F0]',
                )}
            >
                <span
                    aria-hidden="true"
                    className={cn(
                        'size-[18px] rounded-full bg-white shadow-sm transition-transform',
                        checked && 'translate-x-4',
                    )}
                />
            </button>
        </div>
    );
}

const MAX_IMAGE_SIZE = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * The product has one photo: it is the cover in the catalog. Picking a
 * file previews it in the cover frame; it is uploaded with the form.
 */
export function ProductPhotoCard({
    currentUrl,
    productName,
    error,
}: {
    currentUrl?: string | null;
    productName?: string;
    error?: string;
}) {
    const inputId = useId();
    const [preview, setPreview] = useState<string | null>(null);
    const [fileError, setFileError] = useState('');
    const shown = preview ?? currentUrl ?? null;

    useEffect(() => {
        return () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        };
    }, [preview]);

    const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        setFileError('');
        setPreview(null);

        if (!file) {
            return;
        }

        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            setFileError('Format foto harus JPG, JPEG, PNG, atau WEBP.');
            event.target.value = '';

            return;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            setFileError('Ukuran foto maksimal 2 MB.');
            event.target.value = '';

            return;
        }

        setPreview(URL.createObjectURL(file));
    };

    return (
        <ProductFormCard
            title="Foto produk"
            hint="1 foto sampul (rasio 3:4) · JPG, PNG, atau WEBP maks 2 MB"
            className="space-y-4 p-6 sm:p-6"
        >
            <label
                htmlFor={inputId}
                className={cn(
                    'group relative mx-auto flex aspect-[3/4] w-full max-w-[260px] cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-[24px] transition-colors focus-within:ring-3 focus-within:ring-brand/25',
                    shown
                        ? 'bg-canvas'
                        : 'border border-dashed border-line bg-[#F8FAFC] hover:border-brand',
                )}
            >
                {shown ? (
                    <>
                        <img
                            src={shown}
                            alt={
                                productName
                                    ? `Foto produk ${productName}`
                                    : 'Pratinjau foto produk'
                            }
                            className="absolute inset-0 size-full object-cover"
                        />
                        <span className="absolute top-3 left-3 rounded-full bg-ink/80 px-2.5 py-1 text-[11px] font-bold text-white">
                            Sampul
                        </span>
                        <span className="absolute right-3 bottom-3 rounded-full bg-white/90 px-3 py-1.5 text-xs font-bold text-ink opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                            Ganti foto
                        </span>
                    </>
                ) : (
                    <>
                        <span className="inline-flex size-11 items-center justify-center rounded-full bg-white text-subtle">
                            <ImagePlus className="size-5" aria-hidden="true" />
                        </span>
                        <span className="text-[13px] font-bold text-ink">
                            Pilih foto produk
                        </span>
                        <span className="text-xs font-medium text-subtle">
                            Foto ini jadi sampul di katalog
                        </span>
                    </>
                )}
                <input
                    id={inputId}
                    name="image"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleChange}
                    className="sr-only"
                    aria-invalid={Boolean(fileError || error)}
                    aria-describedby={`${inputId}-error`}
                />
            </label>
            {currentUrl && preview === null && (
                <p className="text-[11px] font-medium text-subtle">
                    Biarkan saja jika tidak ingin mengganti foto.
                </p>
            )}
            <InputError id={`${inputId}-error`} message={fileError || error} />
        </ProductFormCard>
    );
}

/** Description textarea with a live character count under it. */
export function useCharacterCount(initial = '') {
    const [count, setCount] = useState(initial.length);

    return {
        count,
        onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) =>
            setCount(event.target.value.length),
    };
}

type PreOrderDefaults = {
    estimate_days?: number | null;
    note?: string | null;
    deadline?: string | null;
    min_quantity?: number | null;
};

/** Pre-order settings, shown when "Terima pre-order" is on. */
export function PreOrderFields({
    defaults = {},
    errors,
}: {
    defaults?: PreOrderDefaults;
    errors: Partial<Record<string, string>>;
}) {
    return (
        <div className="grid gap-3.5 rounded-[24px] bg-canvas/60 p-4 sm:grid-cols-2">
            <ProductFormField
                label="Estimasi pre-order"
                htmlFor="pre_order_estimate_days"
                required
                error={errors.pre_order_estimate_days}
                errorId="pre_order_estimate_days-error"
            >
                <AffixInput
                    id="pre_order_estimate_days"
                    name="pre_order_estimate_days"
                    type="number"
                    required
                    min={1}
                    max={365}
                    step={1}
                    inputMode="numeric"
                    suffix="hari"
                    defaultValue={defaults.estimate_days ?? 7}
                    className="bg-white"
                    aria-invalid={Boolean(errors.pre_order_estimate_days)}
                />
            </ProductFormField>
            <ProductFormField
                label="Deadline pre-order"
                htmlFor="pre_order_deadline"
                error={errors.pre_order_deadline}
                errorId="pre_order_deadline-error"
            >
                <AffixInput
                    id="pre_order_deadline"
                    name="pre_order_deadline"
                    type="date"
                    defaultValue={defaults.deadline ?? ''}
                    className="bg-white"
                    aria-invalid={Boolean(errors.pre_order_deadline)}
                />
            </ProductFormField>
            <ProductFormField
                label="Minimum kuota"
                htmlFor="pre_order_min_quantity"
                hint="Opsional. Produksi dimulai setelah kuota terpenuhi."
                error={errors.pre_order_min_quantity}
                errorId="pre_order_min_quantity-error"
            >
                <AffixInput
                    id="pre_order_min_quantity"
                    name="pre_order_min_quantity"
                    type="number"
                    min={1}
                    max={100000}
                    step={1}
                    inputMode="numeric"
                    suffix="pcs"
                    defaultValue={defaults.min_quantity ?? ''}
                    placeholder="Opsional"
                    className="bg-white"
                    aria-invalid={Boolean(errors.pre_order_min_quantity)}
                />
            </ProductFormField>
            <ProductFormField
                label="Catatan pre-order"
                htmlFor="pre_order_note"
                error={errors.pre_order_note}
                errorId="pre_order_note-error"
            >
                <AffixInput
                    id="pre_order_note"
                    name="pre_order_note"
                    maxLength={255}
                    defaultValue={defaults.note ?? ''}
                    placeholder="Mis. diproduksi setelah kuota terkumpul"
                    className="bg-white tabular-nums"
                    aria-invalid={Boolean(errors.pre_order_note)}
                />
            </ProductFormField>
        </div>
    );
}
