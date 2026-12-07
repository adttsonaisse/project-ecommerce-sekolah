import type { Notification } from '@/types/notifications';
import { NotificationItem } from './NotificationItem';

export function NotificationGroup({
    label,
    items,
    onMarkAsRead,
    onDismiss,
}: {
    label: string;
    items: Notification[];
    onMarkAsRead?: (key: string) => void;
    onDismiss?: (key: string) => void;
}) {
    return (
        <div className="mb-8">
            <h3 className="mb-3 px-1 text-xs font-semibold tracking-wider text-[#6e6e73] uppercase">
                {label}
            </h3>

            <div className="space-y-2.5">
                {items.map((notification) => (
                    <NotificationItem
                        key={notification.key}
                        notification={notification}
                        onMarkAsRead={onMarkAsRead}
                        onDismiss={onDismiss}
                        showActions={true}
                    />
                ))}
            </div>
        </div>
    );
}
