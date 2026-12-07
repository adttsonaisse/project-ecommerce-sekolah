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
                'overflow-hidden rounded-[12px] border-0 bg-[#f5f5f7]',
                className,
            )}
        >
            {hasHeader && (
                <div className="flex flex-col gap-3 border-b border-[#d2d2d7]/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                    <div className="min-w-0 space-y-0.5">
                        {title && (
                            <h2 className="font-heading text-[17px] font-semibold tracking-[-0.021em] text-[#1d1d1f]">
                                {title}
                            </h2>
                        )}
                        {description && (
                            <p className="text-sm text-[#6e6e73]">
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

            <div className={cn(!noPadding && 'p-4 sm:p-6', contentClassName)}>
                {children}
            </div>
        </section>
    );
}
