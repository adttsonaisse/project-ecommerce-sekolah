import type { InertiaLinkProps } from '@inertiajs/react';
import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { WorkspaceUtilities } from './workspace-utilities';

type WorkspaceHeaderProps = {
    title: ReactNode;
    description?: string;
    backHref?: NonNullable<InertiaLinkProps['href']>;
    backLabel?: string;
    badge?: ReactNode;
    actions?: ReactNode;
    /** Notification bell at the end of the row (desktop). */
    utilities?: boolean;
    className?: string;
};

export function WorkspaceHeader({
    title,
    description,
    backHref,
    backLabel = 'Kembali',
    badge,
    actions,
    utilities = true,
    className,
}: WorkspaceHeaderProps) {
    return (
        <header
            className={cn(
                'flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between',
                className,
            )}
        >
            <div className="min-w-0 flex-1 space-y-1">
                {backHref && (
                    <div className="pb-1">
                        <Link
                            href={backHref}
                            className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-bold text-brand transition-colors hover:bg-white hover:text-brand focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:min-h-9"
                        >
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            <span>{backLabel}</span>
                        </Link>
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-2xl font-extrabold text-ink sm:text-[26px] sm:leading-tight">
                        {title}
                    </h1>
                    {badge}
                </div>

                {description && (
                    <p className="max-w-2xl text-sm leading-relaxed font-medium text-subtle">
                        {description}
                    </p>
                )}
            </div>

            {(actions || utilities) && (
                <div
                    className={cn(
                        'flex flex-wrap items-center gap-3 sm:shrink-0 sm:justify-end [&_[data-slot=button][data-variant=outline]]:border-transparent [&_[data-slot=button][data-variant=outline]]:hover:bg-white/70',
                        !actions && 'max-md:hidden',
                    )}
                >
                    {actions}
                    {utilities && (
                        <WorkspaceUtilities className="hidden md:flex" />
                    )}
                </div>
            )}
        </header>
    );
}

export function WorkspaceHeaderLinkButton({
    href,
    children,
    variant = 'outline',
}: {
    href: NonNullable<InertiaLinkProps['href']>;
    children: ReactNode;
    variant?: 'default' | 'outline' | 'secondary';
}) {
    return (
        <Button asChild variant={variant}>
            <Link href={href}>{children}</Link>
        </Button>
    );
}
