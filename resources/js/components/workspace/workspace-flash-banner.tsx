import { useState } from 'react';
import { Alert } from '@/components/ui/alert';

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
    const [dismissedMessage, setDismissedMessage] = useState<string | null>(
        null,
    );

    if (!message || dismissedMessage === message) {
        return null;
    }

    return (
        <Alert
            variant="banner"
            tone={error ? 'danger' : success ? 'success' : 'info'}
            aria-live="polite"
            onDismiss={
                dismissible ? () => setDismissedMessage(message) : undefined
            }
            className={className}
        >
            {message}
        </Alert>
    );
}
