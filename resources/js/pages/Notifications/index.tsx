import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { CheckCircle2, Settings2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { NotificationEmptyState } from '@/components/notifications/NotificationEmptyState';
import { NotificationFilterBar } from '@/components/notifications/NotificationFilterBar';
import { NotificationGroup } from '@/components/notifications/NotificationGroup';
import { Button } from '@/components/ui/button';
import { WorkspacePagination } from '@/components/workspace';
import { groupNotificationsByDate } from '@/lib/formatNotificationTimestamp';
import { destroy as destroyNotification } from '@/routes/notifications';
import type { PaginatedNotifications } from '@/types/notifications';

type NotificationsPageProps = SharedPageProps & PaginatedNotifications;

const filterEmptyLabel: Record<string, string> = {
    all: 'Belum ada notifikasi',
    unread: 'Tidak ada notifikasi yang belum dibaca',
    read: 'Tidak ada notifikasi yang sudah dibaca',
    order: 'Tidak ada notifikasi pesanan',
    stock: 'Tidak ada notifikasi stok',
    product: 'Tidak ada notifikasi produk',
    review: 'Tidak ada notifikasi ulasan',
    payment: 'Tidak ada notifikasi pembayaran',
    system: 'Tidak ada notifikasi sistem',
    promotion: 'Tidak ada notifikasi promosi',
};

export default function NotificationsPage() {
    const props = usePage<NotificationsPageProps>().props;
    const [filter, setFilter] = useState(props.filter || 'all');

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

    const navigatePage = (targetPage: number) => {
        router.get(
            '/notifications',
            {
                page: targetPage,
                ...(filter !== 'all' ? { filter } : {}),
            },
            { preserveState: true },
        );
    };

    return (
        <>
            <Head title="Notifikasi" />

            <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6">
                <header className="flex flex-col gap-4 border-b border-[#d2d2d7]/60 pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-1">
                        <h1 className="font-heading text-2xl font-semibold tracking-[-0.022em] text-[#1d1d1f] sm:text-3xl">
                            Notifikasi
                        </h1>
                        <p className="text-sm text-[#6e6e73]">
                            Pembaruan pesanan, ulasan, dan info penting akunmu.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {hasUnread && (
                            <Button
                                type="button"
                                onClick={handleMarkAllAsRead}
                                size="sm"
                            >
                                <CheckCircle2
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Tandai Semua Dibaca
                            </Button>
                        )}
                        <Button asChild variant="outline" size="icon">
                            <Link
                                href="/notifications/preferences"
                                aria-label="Pengaturan notifikasi"
                                title="Pengaturan notifikasi"
                            >
                                <Settings2
                                    className="size-5"
                                    aria-hidden="true"
                                />
                            </Link>
                        </Button>
                    </div>
                </header>

                <NotificationFilterBar
                    currentFilter={filter}
                    onFilterChange={setFilter}
                />

                {filteredNotifications.length > 0 ? (
                    <div className="space-y-4">
                        {groupedNotifications.map((group) => (
                            <NotificationGroup
                                key={group.label}
                                label={group.label}
                                items={[...group.items]}
                                onMarkAsRead={handleMarkAsRead}
                                onDismiss={handleDismiss}
                            />
                        ))}
                    </div>
                ) : (
                    <NotificationEmptyState
                        title={
                            filterEmptyLabel[filter] ?? 'Tidak ada notifikasi'
                        }
                        description="Coba pilih filter lain untuk melihat riwayat pemberitahuanmu."
                    />
                )}

                {props.meta.total > 0 && (
                    <WorkspacePagination
                        currentPage={props.meta.current_page}
                        lastPage={props.meta.last_page}
                        from={props.meta.from}
                        to={props.meta.to}
                        total={props.meta.total}
                        itemLabel="notifikasi"
                        prevUrl={
                            props.meta.current_page > 1
                                ? `/notifications?page=${props.meta.current_page - 1}`
                                : null
                        }
                        nextUrl={
                            props.meta.current_page < props.meta.last_page
                                ? `/notifications?page=${props.meta.current_page + 1}`
                                : null
                        }
                        onNavigate={(url) => {
                            const parsed = new URL(url, window.location.origin);
                            const nextPage = Number(
                                parsed.searchParams.get('page') ?? 1,
                            );
                            navigatePage(nextPage);
                        }}
                    />
                )}
            </div>
        </>
    );
}
