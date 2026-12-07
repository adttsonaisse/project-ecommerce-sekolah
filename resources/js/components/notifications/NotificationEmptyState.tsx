import { Link } from '@inertiajs/react';
import { Bell } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface NotificationEmptyStateProps {
    title?: string;
    description?: string;
    ctaLabel?: string;
    ctaHref?: string;
}

export function NotificationEmptyState({
    title = 'Tidak ada notifikasi baru',
    description = 'Anda akan melihat notifikasi di sini ketika ada pembaruan',
    ctaLabel,
    ctaHref,
}: NotificationEmptyStateProps) {
    return (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-[#f5f5f7]">
                <Bell className="size-6 text-[#6e6e73]" aria-hidden="true" />
            </div>

            <h3 className="mb-1.5 text-base leading-6 font-semibold text-[#1d1d1f]">
                {title}
            </h3>

            <p className="max-w-[32ch] text-sm leading-5 text-[#6e6e73]">
                {description}
            </p>

            {ctaLabel && ctaHref && (
                <Button
                    asChild
                    size="sm"
                    variant="pill"
                    className="mt-5 px-4 text-sm font-semibold"
                >
                    <Link href={ctaHref}>{ctaLabel}</Link>
                </Button>
            )}
        </div>
    );
}
