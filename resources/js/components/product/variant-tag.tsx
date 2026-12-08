import { cn } from '@/lib/utils';

type VariantTagProps = {
    name: string;
    label?: string | null;
    className?: string;
};

/**
 * The chosen product variant on cart, checkout and order lines,
 * e.g. "Ukuran: M".
 */
export function VariantTag({ name, label, className }: VariantTagProps) {
    return (
        <span
            className={cn(
                'inline-flex max-w-full items-center truncate rounded-full bg-canvas px-2.5 py-0.5 text-[11px] font-semibold text-subtle',
                className,
            )}
        >
            {label ? `${label}: ` : 'Varian: '}
            <span className="ml-0.5 font-bold text-ink">{name}</span>
        </span>
    );
}
