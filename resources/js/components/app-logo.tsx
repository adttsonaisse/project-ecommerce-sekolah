import AppLogoIcon from '@/components/app-logo-icon';
import { cn } from '@/lib/utils';

type Props = {
    title?: string;
    subtitle?: string | null;
    variant?: 'light' | 'dark';
};

export default function AppLogo({
    title = 'EduCart',
    subtitle = 'Portal Sekolah',
    variant = 'light',
}: Props) {
    const isDark = variant === 'dark';

    return (
        <span className="inline-flex min-w-0 items-center gap-2.5">
            <span
                className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-[8px] p-1',
                    isDark ? 'bg-white/95' : 'bg-[#f5f5f7]',
                )}
            >
                <AppLogoIcon
                    width={28}
                    height={28}
                    alt=""
                    className="size-7 object-contain"
                />
            </span>
            <span className="grid min-w-0 flex-1 text-left">
                <span
                    className={cn(
                        'truncate font-heading text-sm leading-tight font-semibold tracking-[-0.021em]',
                        isDark ? 'text-[#f5f5f7]' : 'text-[#1d1d1f]',
                    )}
                >
                    {title}
                </span>
                {subtitle && (
                    <span
                        className={cn(
                            'truncate text-[11px] leading-tight font-normal',
                            isDark ? 'text-[#98989d]' : 'text-[#6e6e73]',
                        )}
                    >
                        {subtitle}
                    </span>
                )}
            </span>
        </span>
    );
}
