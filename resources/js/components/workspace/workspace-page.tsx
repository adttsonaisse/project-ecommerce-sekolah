import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type MaxWidth = 'full' | '5xl' | '4xl' | '3xl';

const maxWidthClassMap: Record<MaxWidth, string> = {
    full: 'w-full',
    '5xl': 'mx-auto w-full max-w-5xl',
    '4xl': 'mx-auto w-full max-w-4xl',
    '3xl': 'mx-auto w-full max-w-3xl',
};

type WorkspacePageProps = {
    children: ReactNode;
    maxWidth?: MaxWidth;
    className?: string;
};

export function WorkspacePage({
    children,
    maxWidth = 'full',
    className,
}: WorkspacePageProps) {
    return (
        <div
            className={cn(
                'space-y-6 px-4 py-5 sm:px-6 sm:py-6',
                maxWidthClassMap[maxWidth],
                className,
            )}
        >
            {children}
        </div>
    );
}
