import { Loader2Icon, XIcon } from 'lucide-react';
import { Toaster as Sonner } from 'sonner';
import type { ToasterProps } from 'sonner';
import { alertIcon } from '@/components/ui/alert';

/** SmeCart.pen "Alert / toast". The look lives in app.css under `.cn-toast`. */
const Toaster = (props: ToasterProps) => {
    const Success = alertIcon.success;
    const Info = alertIcon.info;
    const Warning = alertIcon.warning;
    const Danger = alertIcon.danger;

    return (
        <Sonner
            theme="light"
            className="toaster group"
            duration={4000}
            position="top-right"
            gap={8}
            offset={80}
            visibleToasts={5}
            closeButton
            icons={{
                success: <Success />,
                info: <Info />,
                warning: <Warning />,
                error: <Danger />,
                loading: <Loader2Icon className="animate-spin" />,
                close: <XIcon />,
            }}
            style={{ '--width': '440px' } as React.CSSProperties}
            toastOptions={{
                unstyled: true,
                closeButtonAriaLabel: 'Tutup pemberitahuan',
                classNames: { toast: 'cn-toast' },
            }}
            {...props}
        />
    );
};

export { Toaster };
