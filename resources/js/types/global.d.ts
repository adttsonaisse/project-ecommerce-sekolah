import type Pusher from 'pusher-js';
import type { Auth } from './auth';
import type {
    HeaderNotificationData,
    NotificationBadgeProps,
} from './notifications';

declare module '@inertiajs/core' {
    interface PageProps {
        name: string;
        auth: Auth;
        flash: {
            success?: string;
            error?: string;
            receipt_url?: string;
            import_summary?: {
                position_code: 'student' | 'teacher';
                created: number;
                updated: number;
                skipped: number;
                errors: Array<{ row: number; message: string }>;
            } | null;
        };
        notificationBadge: NotificationBadgeProps;
        chatBadge: {
            unreadCount: number;
        };
        adminHeader: HeaderNotificationData | null;
        sellerHeader:
            | (HeaderNotificationData & {
                  pendingOrdersCount?: number;
              })
            | null;
        adminJurusanHeader:
            | (HeaderNotificationData & {
                  upJurusanName?: string | null;
                  pendingConsignmentsCount?: number;
              })
            | null;
        picketOfficerHeader:
            | (HeaderNotificationData & {
                  upJurusanName?: string | null;
                  pendingReceivingCount?: number;
              })
            | null;
        buyerHeader: {
            cartItemsCount: number;
            activeOrdersCount?: number;
            notifications: HeaderNotificationData['notifications'];
        } | null;
        shoppingMode: string | null;
        sidebarOpen: boolean;
    }
}

declare global {
    interface Window {
        Pusher?: typeof Pusher;
        __NOTIF_COUNT__?: number;
        __toasts__?: Array<{
            id: string;
            message: string;
            type: 'success' | 'error' | 'info';
        }>;
    }
}

export {};
