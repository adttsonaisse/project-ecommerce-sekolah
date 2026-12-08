import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

type WorkspaceFlashBannerProps = {
    success?: string | null;
    error?: string | null;
    info?: string | null;
    dismissible?: boolean;
    className?: string;
};

export function WorkspaceFlashBanner({
    success,
    error,
    info,
    dismissible = true,
    className,
}: WorkspaceFlashBannerProps) {
    const message = error ?? success ?? info ?? null;
    const tone = error ? 'error' : success ? 'success' : info ? 'info' : null;
    const [dismissedMessage, setDismissedMessage] = useState<string | null>(
        null,
    );

    if (!message || !tone || dismissedMessage === message) {
        return null;
    }

    const Icon =
        tone === 'error'
            ? AlertCircle
            : tone === 'success'
              ? CheckCircle2
              : Info;

    const styles =
        tone === 'error'
            ? 'bg-[#FEE2E2] text-[#B91C1C]'
            : tone === 'success'
              ? 'bg-[#DCFCE7] text-[#166534]'
              : 'bg-brand-soft text-brand-strong';

    return (
        <div
            role={tone === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={cn(
                'flex items-start justify-between gap-3 rounded-[22px] px-4 py-3 text-sm font-semibold',
                styles,
                className,
            )}
        >
            <div className="flex min-w-0 items-start gap-2.5 pt-0.5">
                <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <p className="leading-relaxed">{message}</p>
            </div>

            {dismissible && (
                <button
                    type="button"
                    onClick={() => setDismissedMessage(message)}
                    aria-label="Tutup pemberitahuan"
                    className="-my-1 -mr-1.5 flex size-11 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-black/5 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:size-9"
                >
                    <X className="size-4" aria-hidden="true" />
                </button>
            )}
        </div>
    );
}
