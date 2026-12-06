import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import type { FlashToast } from '@/types/ui';

const ALLOWED_TOAST_TYPES = new Set<FlashToast['type']>([
    'success',
    'info',
    'warning',
    'error',
]);

export function useFlashToast(): void {
    useEffect(() => {
        return router.on('flash', (event) => {
            const flash = (event as CustomEvent).detail?.flash;
            const data = flash?.toast as Partial<FlashToast> | undefined;

            if (!data || typeof data.message !== 'string') {
                return;
            }

            const toastType =
                data.type && ALLOWED_TOAST_TYPES.has(data.type)
                    ? data.type
                    : 'info';

            toast[toastType](data.message);
        });
    }, []);
}
