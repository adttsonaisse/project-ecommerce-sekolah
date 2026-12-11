import { createInertiaApp } from '@inertiajs/react';
import { FeedbackHost } from '@/components/feedback/feedback-host';
import { GlobalFlashToast } from '@/components/global-flash-toast';
import { LogoutDialogHost } from '@/components/logout-dialog';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import AppHeaderLayout from '@/layouts/app/app-header-layout';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = import.meta.env.VITE_APP_NAME || 'SmeCart';

// Jangan definisikan komponen React di file ini. React Fast Refresh akan
// mengimpor ulang file yang berisi komponen, sehingga setelah hot update
// aplikasi berjalan dua kali dan setiap popup serta toast muncul dobel.
createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    layout: (name) => {
        switch (true) {
            case name === 'welcome':
            case name === 'search/input':
            case name === 'auth/login':
            case name === 'auth/register':
                return null;
            case name.startsWith('catalog/'):
            case name.startsWith('search/'):
                return AppHeaderLayout;
            case name.startsWith('auth/'):
                return AuthLayout;
            case name.startsWith('settings/'):
                return [AppLayout, SettingsLayout];
            default:
                return AppLayout;
        }
    },
    strictMode: true,
    withApp(app) {
        return (
            <TooltipProvider delayDuration={0}>
                <GlobalFlashToast />
                {app}
                <FeedbackHost />
                <LogoutDialogHost />
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4F46E5',
    },
});
