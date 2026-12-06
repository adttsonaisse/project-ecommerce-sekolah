import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Link, router, usePage } from '@inertiajs/react';
import { CheckCircle2, Settings2 } from 'lucide-react';
import { useState, useCallback } from 'react';
import { toast } from 'sonner';
import { NotificationEmptyState } from '@/components/notifications/NotificationEmptyState';
import { NotificationFilterBar } from '@/components/notifications/NotificationFilterBar';
import { NotificationGroup } from '@/components/notifications/NotificationGroup';
import { Button } from '@/components/ui/button';
import { groupNotificationsByDate } from '@/lib/formatNotificationTimestamp';
import { destroy as destroyNotification } from '@/routes/notifications';
import type { PaginatedNotifications } from '@/types/notifications';

type NotificationsPageProps = SharedPageProps & PaginatedNotifications;

export default function NotificationsPage() {
    const props = usePage<NotificationsPageProps>().props;

    const [selectedKeys, setSelectedKeys] = useState<string[]>([]);
    const [filter, setFilter] = useState(props.filter || 'all');

    // Mark all as read
    const handleMarkAllAsRead = useCallback(() => {
        router.post(
            '/notifications/mark-all-as-read',
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    toast.success('Semua notifikasi ditandai sebagai dibaca');
                },
                onError: () => {
                    toast.error('Gagal menandai semua sebagai dibaca');
                },
            },
        );
    }, []);

    // Batch mark selected as read
    const handleBatchMarkAsRead = useCallback(() => {
        if (selectedKeys.length === 0) {
            return;
        }

        router.post(
            '/notifications/batch-read',
            { keys: selectedKeys },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedKeys([]);
                    toast.success(
                        `${selectedKeys.length} notifikasi ditandai sebagai dibaca`,
                    );
                },
                onError: () => {
                    toast.error('Gagal menandai notifikasi sebagai dibaca');
                },
            },
        );
    }, [selectedKeys]);

    const handleMarkAsRead = useCallback(() => {
        router.reload({ only: ['notifications', 'meta', 'notificationBadge'] });
    }, []);

    const handleDismiss = useCallback((key: string) => {
        router.delete(destroyNotification(key).url, {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Notifikasi dihapus');
            },
            onError: () => {
                toast.error('Gagal menghapus notifikasi');
            },
        });
    }, []);

    // Get filtered notifications
    const getFilteredNotifications = (): Array<
        PaginatedNotifications['notifications'][number]
    > => {
        const base = props.notifications;

        if (filter === 'unread') {
            return base.filter((n) => !n.is_read);
        }

        if (filter === 'read') {
            return base.filter((n) => n.is_read);
        }

        if (
            [
                'order',
                'stock',
                'product',
                'review',
                'payment',
                'system',
                'promotion',
            ].includes(filter)
        ) {
            return base.filter((n) => n.type === filter);
        }

        return base;
    };

    const filteredNotifications = getFilteredNotifications();
    const groupedNotifications = groupNotificationsByDate(
        filteredNotifications,
    );

    const hasUnread = filteredNotifications.some((n) => !n.is_read);
    const hasSelected = selectedKeys.length > 0;

    return (
        <div className="min-h-screen bg-slate-50">
            {/* Sticky Header */}
            <header className="sticky top-0 z-10 border-b border-slate-200 bg-white shadow-sm">
                <div className="mx-auto max-w-3xl px-4 sm:px-6">
                    {/* Title bar */}
                    <div className="flex h-16 items-center justify-between px-4">
                        <h1 className="text-2xl font-semibold text-slate-900">
                            Notifikasi
                        </h1>

                        {/* Action buttons */}
                        <div className="flex items-center gap-2">
                            <Button
                                asChild
                                variant="ghost"
                                size="icon"
                                title="Pengaturan notifikasi"
                                className="text-slate-500 hover:bg-slate-100 hover:text-[#0080FF]"
                            >
                                <Link
                                    href="/notifications/preferences"
                                    aria-label="Pengaturan notifikasi"
                                >
                                    <Settings2 className="size-5" />
                                </Link>
                            </Button>
                            {hasUnread && (
                                <Button
                                    onClick={handleMarkAllAsRead}
                                    size="sm"
                                    className="hidden sm:inline-flex"
                                >
                                    <CheckCircle2 className="mr-2 size-4" />
                                    Tandai Semua Dibaca
                                </Button>
                            )}
                        </div>
                    </div>

                    {/* Filter bar */}
                    <NotificationFilterBar
                        currentFilter={filter}
                        onFilterChange={setFilter}
                    />
                </div>
            </header>

            {/* Batch action bar (only when items selected) */}
            {hasSelected && (
                <div className="sticky top-36 z-10 bg-blue-600 text-white shadow-lg">
                    <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
                        <span className="font-medium">
                            {selectedKeys.length} notifikasi dipilih
                        </span>
                        <div className="flex gap-2">
                            <Button
                                onClick={handleBatchMarkAsRead}
                                size="sm"
                                variant="secondary"
                                className="bg-white text-blue-600 hover:bg-slate-100"
                            >
                                <CheckCircle2 className="mr-2 size-4" />
                                Tandai Dibaca
                            </Button>
                            <button
                                onClick={() => setSelectedKeys([])}
                                className="rounded-lg p-2 transition-colors hover:bg-blue-700"
                                aria-label="Batalkan pemilihan"
                            >
                                <svg
                                    className="size-5"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Main content */}
            <main className="mx-auto max-w-3xl py-6">
                {filteredNotifications.length > 0 ? (
                    <>
                        {groupedNotifications.map((group) => (
                            <NotificationGroup
                                key={group.label}
                                label={group.label}
                                items={[...group.items]}
                                onMarkAsRead={handleMarkAsRead}
                                onDismiss={handleDismiss}
                            />
                        ))}
                    </>
                ) : (
                    <NotificationEmptyState
                        title={
                            filter === 'unread'
                                ? 'Tidak ada notifikasi yang belum dibaca'
                                : filter === 'read'
                                  ? 'Tidak ada notifikasi yang sudah dibaca'
                                  : `Tidak ada notifikasi ${filter}`
                        }
                        description="Coba ubah filter untuk melihat notifikasi lain"
                    />
                )}

                {/* Pagination info */}
                {props.meta.total > 0 && (
                    <div className="mt-8 px-4 text-center">
                        <p className="text-sm text-slate-500">
                            Menampilkan {props.meta.from}–{props.meta.to} dari{' '}
                            {props.meta.total} notifikasi
                        </p>

                        {/* Simple pagination controls */}
                        {props.meta.last_page > 1 && (
                            <div className="mt-4 flex justify-center gap-2">
                                <Button
                                    onClick={() =>
                                        router.get(
                                            '/notifications',
                                            {
                                                page:
                                                    props.meta.current_page - 1,
                                                ...(filter !== 'all'
                                                    ? { filter }
                                                    : {}),
                                            },
                                            { preserveState: true },
                                        )
                                    }
                                    disabled={props.meta.current_page <= 1}
                                    size="sm"
                                    variant="outline"
                                >
                                    Sebelumnya
                                </Button>

                                <span className="px-4 py-2 text-sm text-slate-600">
                                    Halaman {props.meta.current_page} /{' '}
                                    {props.meta.last_page}
                                </span>

                                <Button
                                    onClick={() =>
                                        router.get(
                                            '/notifications',
                                            {
                                                page:
                                                    props.meta.current_page + 1,
                                                ...(filter !== 'all'
                                                    ? { filter }
                                                    : {}),
                                            },
                                            { preserveState: true },
                                        )
                                    }
                                    disabled={
                                        props.meta.current_page >=
                                        props.meta.last_page
                                    }
                                    size="sm"
                                    variant="outline"
                                >
                                    Selanjutnya
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
