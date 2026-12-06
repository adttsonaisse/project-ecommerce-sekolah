import type { FormEventHandler, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type WorkspaceFilterBarProps = {
    onSubmit?: FormEventHandler<HTMLFormElement>;
    children: ReactNode;
    className?: string;
};

export function WorkspaceFilterBar({
    onSubmit,
    children,
    className,
}: WorkspaceFilterBarProps) {
    if (onSubmit) {
        return (
            <form
                onSubmit={onSubmit}
                className={cn(
                    'rounded-xl border border-slate-200 bg-white p-4 sm:p-5',
                    className,
                )}
            >
                {children}
            </form>
        );
    }

    return (
        <div
            className={cn(
                'rounded-xl border border-slate-200 bg-white p-4 sm:p-5',
                className,
            )}
        >
            {children}
        </div>
    );
}
