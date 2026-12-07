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
                    'rounded-[12px] border-0 bg-[#f5f5f7] p-4 sm:p-5',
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
                'rounded-[12px] border-0 bg-[#f5f5f7] p-4 sm:p-5',
                className,
            )}
        >
            {children}
        </div>
    );
}
