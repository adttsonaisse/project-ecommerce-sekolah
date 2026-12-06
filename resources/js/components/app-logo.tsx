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
                    'flex size-9 shrink-0 items-center justify-center rounded-[10px] border p-1',
                    isDark
                        ? 'border-slate-700/80 bg-white'
                        : 'border-[#E6E2D8] bg-white',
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
                        'font-heading truncate text-sm leading-tight font-bold tracking-tight',
                        isDark ? 'text-slate-50' : 'text-[#111827]',
                    )}
                >
                    {title}
                </span>
                {subtitle && (
                    <span
                        className={cn(
                            'truncate text-[11px] leading-tight font-medium',
                            isDark ? 'text-slate-300' : 'text-[#57534E]',
                        )}
                    >
                        {subtitle}
                    </span>
                )}
            </span>
        </span>
    );
}
