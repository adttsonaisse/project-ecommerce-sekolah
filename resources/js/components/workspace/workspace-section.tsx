import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type WorkspaceSectionProps = {
    title?: ReactNode;
    description?: string;
    headerAction?: ReactNode;
    noPadding?: boolean;
    children: ReactNode;
    className?: string;
    contentClassName?: string;
};

export function WorkspaceSection({
    title,
    description,
    headerAction,
    noPadding = false,
    children,
    className,
    contentClassName,
}: WorkspaceSectionProps) {
    const hasHeader = Boolean(title || description || headerAction);

    return (
        <section
            className={cn(
                'overflow-hidden rounded-xl border border-slate-200 bg-white',
                className,
            )}
        >
            {hasHeader && (
                <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                    <div className="min-w-0 space-y-0.5">
                        {title && (
                            <h2 className="font-heading text-base font-semibold text-slate-900">
                                {title}
                            </h2>
                        )}
                        {description && (
                            <p className="text-sm text-slate-600">
                                {description}
                            </p>
                        )}
                    </div>
                    {headerAction && (
                        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                            {headerAction}
                        </div>
                    )}
                </div>
            )}

            <div className={cn(!noPadding && 'p-4 sm:p-5', contentClassName)}>
                {children}
            </div>
        </section>
    );
}
