import { ShoppingCart } from 'lucide-react';
import { cn } from '@/lib/utils';

type Props = {
    className?: string;
    size?: number;
};

/** SmeCart brand mark: indigo circle with a white cart (DESIGN.md "Brand Mark"). */
export default function AppLogoIcon({ className, size = 36 }: Props) {
    return (
        <span
            aria-hidden="true"
            className={cn(
                'inline-flex shrink-0 items-center justify-center rounded-full bg-brand text-white',
                className,
            )}
            style={{ width: size, height: size }}
        >
            <ShoppingCart style={{ width: size / 2, height: size / 2 }} />
        </span>
    );
}
