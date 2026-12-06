import type { InertiaLinkProps } from '@inertiajs/react';
import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type WorkspaceHeaderProps = {
    title: ReactNode;
    description?: string;
    backHref?: NonNullable<InertiaLinkProps['href']>;
    backLabel?: string;
    badge?: ReactNode;
    actions?: ReactNode;
    className?: string;
};

export function WorkspaceHeader({
    title,
    description,
    backHref,
    backLabel = 'Kembali',
    badge,
    actions,
    className,
}: WorkspaceHeaderProps) {
    return (
        <header
            className={cn(
                'flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between',
                className,
            )}
        >
            <div className="min-w-0 space-y-1.5">
                {backHref && (
                    <div className="pb-1">
                        <Link
                            href={backHref}
                            className="inline-flex min-h-11 items-center gap-1.5 rounded-[8px] px-2 -ml-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none sm:min-h-9"
                        >
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            <span>{backLabel}</span>
                        </Link>
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="font-heading text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.625rem]">
                        {title}
                    </h1>
                    {badge}
                </div>

                {description && (
                    <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
                        {description}
                    </p>
                )}
            </div>

            {actions && (
                <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0 sm:justify-end">
                    {actions}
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
