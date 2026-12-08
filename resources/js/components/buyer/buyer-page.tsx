import { cn } from '@/lib/utils';

/**
 * Buyer storefront content column: 1280px content inside the 1440 screen
 * (20px screen padding + 60px inset on desktop, 16px on mobile).
 */
export function BuyerPage({
    className,
    children,
}: {
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div
            className={cn(
                'mx-auto flex w-full max-w-[1440px] flex-col gap-5 px-4 pt-2 pb-10 sm:px-5 lg:px-20 lg:pt-4',
                className,
            )}
        >
            {children}
        </div>
    );
}

export function BuyerPageTitle({
    title,
    subtitle,
    actions,
}: {
    title: React.ReactNode;
    subtitle?: React.ReactNode;
    actions?: React.ReactNode;
}) {
    return (
        <header className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-xl font-extrabold text-ink sm:text-[26px] sm:leading-tight">
                    {title}
                </h1>
                {subtitle && (
                    <p className="text-[13px] font-medium text-subtle sm:text-sm">
                        {subtitle}
                    </p>
                )}
            </div>
            {actions && (
                <div className="flex shrink-0 items-center gap-2">
                    {actions}
                </div>
            )}
        </header>
    );
}
