import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';

type Props = {
    title?: string;
    subtitle?: string | null;
    variant?: 'light' | 'dark';
    size?: number;
    /** Show only the brand mark below the `sm` breakpoint. */
    compactOnMobile?: boolean;
};

export default function AppLogo({
    title = 'SmeCart',
    subtitle = null,
    variant = 'light',
    size = 36,
    compactOnMobile = false,
}: Props) {
    const isDark = variant === 'dark';

    return (
        <span className="inline-flex min-w-0 items-center gap-2 sm:gap-2.5">
            <AppLogoIcon size={size} />
            <span
                className={cn(
                    'grid min-w-0 flex-1 text-left group-data-[collapsible=icon]:hidden',
                    compactOnMobile && 'max-sm:sr-only',
                )}
            >
                <span
                    className={cn(
                        'truncate font-heading text-[17px] leading-tight font-extrabold tracking-[-0.03em] sm:text-xl',
                        isDark ? 'text-white' : 'text-ink',
                    )}
                >
                    {title === 'SmeCart' ? (
                        <>
                            <span>Sme</span>
                            <span
                                className={
                                    isDark ? 'text-[#A5B4FC]' : 'text-brand'
                                }
                            >
                                Cart
                            </span>
                        </>
                    ) : (
                        title
                    )}
                </span>
                {subtitle && (
                    <span
                        className={cn(
                            'truncate text-[11px] leading-tight font-medium',
                            isDark ? 'text-[#94A3B8]' : 'text-subtle',
                        )}
                    >
                        {subtitle}
                    </span>
                )}
            </span>
        </span>
    );
}
