import type { InertiaLinkProps } from '@inertiajs/react';
import { Link } from '@inertiajs/react';
import { Inbox } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { isValidElement } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type ActionConfig = {
    label: string;
    href?: NonNullable<InertiaLinkProps['href']>;
    onClick?: () => void;
};

type WorkspaceEmptyStateProps = {
    icon?: LucideIcon | ReactNode;
    title: string;
    description: string;
    action?: ActionConfig;
    secondaryAction?: ActionConfig;
    children?: ReactNode;
    className?: string;
};

function renderWorkspaceIcon(icon: LucideIcon | ReactNode) {
    if (isValidElement(icon)) {
        return icon;
    }

    if (
        typeof icon === 'function' ||
        (typeof icon === 'object' && icon !== null && '$$typeof' in icon)
    ) {
        const IconComponent = icon as LucideIcon;

        return <IconComponent className="size-5" aria-hidden="true" />;
    }

    return icon;
}

export function WorkspaceEmptyState({
    icon = Inbox,
    title,
    description,
    action,
    secondaryAction,
    children,
    className,
}: WorkspaceEmptyStateProps) {
    return (
        <div
            className={cn(
                'flex flex-col items-center justify-center rounded-[12px] border-0 bg-[#f5f5f7] px-6 py-12 text-center',
                className,
            )}
        >
            <span className="mb-4 flex size-12 items-center justify-center rounded-[12px] bg-white text-[#0071e3]">
                {renderWorkspaceIcon(icon)}
            </span>

            <h3 className="font-heading text-[17px] font-semibold tracking-[-0.021em] text-[#1d1d1f]">
                {title}
            </h3>
            <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#6e6e73]">
                {description}
            </p>

            {(action || secondaryAction || children) && (
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    {action &&
                        (action.href ? (
                            <Button asChild>
                                <Link href={action.href}>{action.label}</Link>
                            </Button>
                        ) : (
                            <Button type="button" onClick={action.onClick}>
                                {action.label}
                            </Button>
                        ))}

                    {secondaryAction &&
                        (secondaryAction.href ? (
                            <Button asChild variant="outline">
                                <Link href={secondaryAction.href}>
                                    {secondaryAction.label}
                                </Link>
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={secondaryAction.onClick}
                            >
                                {secondaryAction.label}
                            </Button>
                        ))}

                    {children}
                </div>
            )}
        </div>
    );
}
