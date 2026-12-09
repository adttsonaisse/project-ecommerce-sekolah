import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppHeader } from '@/components/app-header';
import { AppShell } from '@/components/app-shell';
import {
    BuyerBottomNav,
    BuyerBottomNavSpacer,
} from '@/components/buyer-bottom-nav';
import { BuyerFooter } from '@/components/buyer-footer';
import { GlobalChatListener } from '@/components/chat/global-chat-listener';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { home } from '@/routes';
import type { AppLayoutProps } from '@/types';

const AUTO_HIDE_BOTTOM_NAV_PREFIXES = [
    '/catalog/',
    '/cart',
    '/checkout',
    '/chats/',
    '/notifications/preferences',
];

export default function AppHeaderLayout({
    children,
    hideBottomNav = false,
}: AppLayoutProps) {
    const { url } = usePage();
    const { isCurrentUrl } = useCurrentUrl();
    const isHomePage = isCurrentUrl(home());
    const shouldHideBottomNav =
        hideBottomNav ||
        AUTO_HIDE_BOTTOM_NAV_PREFIXES.some((prefix) => url.startsWith(prefix));

    return (
        <AppShell
            variant="header"
            className={isHomePage ? 'bg-white' : 'bg-canvas'}
        >
            <GlobalChatListener />
            <AppHeader />
            <AppContent variant="header">{children}</AppContent>
            {isHomePage && <BuyerFooter />}
            {!shouldHideBottomNav && (
                <>
                    <BuyerBottomNavSpacer />
                    <BuyerBottomNav />
                </>
            )}
        </AppShell>
    );
}
