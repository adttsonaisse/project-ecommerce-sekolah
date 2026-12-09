import { createInertiaApp } from '@inertiajs/react';
import { LogoutDialogHost } from '@/components/logout-dialog';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useFlashToast } from '@/hooks/use-flash-toast';
import AppHeaderLayout from '@/layouts/app/app-header-layout';
import AppLayout from '@/layouts/app-layout';
import AuthLayout from '@/layouts/auth-layout';
import SettingsLayout from '@/layouts/settings/layout';

const appName = import.meta.env.VITE_APP_NAME || 'SmeCart';

// Dipanggil sekali secara global agar semua halaman (wishlist, checkout,
// orders, dll.) mendapat flash toast dari redirect backend.
function GlobalFlashToast() {
    useFlashToast();

    return null;
}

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
                <LogoutDialogHost />
                <Toaster />
            </TooltipProvider>
        );
    },
    progress: {
        color: '#4F46E5',
    },
});
