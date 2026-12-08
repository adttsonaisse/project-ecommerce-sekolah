import { cn } from '@/lib/utils';

type VariantStock = {
    id: number;
    name: string;
    stock: number;
};

type VariantStockChipsProps = {
    label: string | null;
    variants: VariantStock[];
    /** Pre-order variants have no stock to show. */
    showStock?: boolean;
    /** Background the chips sit on, so they stay visible. */
    surface?: 'white' | 'canvas';
    className?: string;
};

/**
 * Stock per variant on product lists, e.g. "S · 6", red when sold out.
 */
export function VariantStockChips({
    label,
    variants,
    showStock = true,
    surface = 'white',
    className,
}: VariantStockChipsProps) {
    if (variants.length === 0) {
        return null;
    }

    return (
        <ul
            aria-label={`Stok per ${(label ?? 'varian').toLowerCase()}`}
            className={cn('flex flex-wrap gap-1', className)}
        >
            {variants.map((variant) => (
                <li
                    key={variant.id}
                    className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                        showStock && variant.stock === 0
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : surface === 'white'
                              ? 'bg-canvas text-subtle'
                              : 'bg-white text-subtle',
                    )}
                >
                    <span className="font-bold text-ink">{variant.name}</span>
                    {showStock && ` · ${variant.stock}`}
                </li>
            ))}
        </ul>
    );
}
