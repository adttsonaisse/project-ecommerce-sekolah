import { usePage } from '@inertiajs/react';
import { AppContent } from '@/components/app-content';
import { AppShell } from '@/components/app-shell';
import { AppSidebar } from '@/components/app-sidebar';
import { AppSidebarHeader } from '@/components/app-sidebar-header';
import { GlobalChatListener } from '@/components/chat/global-chat-listener';
import { WorkspaceBottomNav } from '@/components/workspace/workspace-bottom-nav';
import { cn } from '@/lib/utils';
import type { AppLayoutProps } from '@/types';

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
    hideBottomNav = false,
}: AppLayoutProps) {
    const page = usePage();
    const isPos = page.url.startsWith('/picket/pos');
    const showBottomNav = !hideBottomNav && !isPos;

    return (
        <AppShell variant="sidebar">
            <GlobalChatListener />
            <AppSidebar />
            <AppContent variant="sidebar" className="overflow-x-hidden">
                <AppSidebarHeader breadcrumbs={breadcrumbs} />
                <div className={cn('flex-1', showBottomNav && 'pb-24 md:pb-0')}>
                    {children}
                </div>
            </AppContent>
            {showBottomNav && <WorkspaceBottomNav />}
        </AppShell>
    );
}
