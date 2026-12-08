import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Head, router, usePage } from '@inertiajs/react';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import { NotificationPreferenceList } from '@/components/notifications/notification-preference-list';
import type { NotificationPreferenceMap } from '@/components/notifications/notification-preference-list';
import { NotificationRow } from '@/components/notifications/notification-row';
import {
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
} from '@/components/workspace';
import { cn } from '@/lib/utils';
import { index as notificationsIndex } from '@/routes/notifications';
import type {
    Notification,
    PaginatedNotifications,
} from '@/types/notifications';

type PageProps = SharedPageProps &
    PaginatedNotifications & {
        counts: Record<string, number>;
        preferences: NotificationPreferenceMap;
        lowStockThreshold: number;
    };

const TABS: { key: string; label: string }[] = [
    { key: 'all', label: 'Semua' },
    { key: 'unread', label: 'Belum dibaca' },
    { key: 'order', label: 'Pesanan' },
    { key: 'stock', label: 'Stok' },
    { key: 'payment', label: 'Pembayaran' },
    { key: 'product', label: 'Produk' },
    { key: 'review', label: 'Ulasan' },
    { key: 'system', label: 'Sistem' },
];

const EMPTY_LABEL: Record<string, string> = {
    all: 'Belum ada notifikasi',
    unread: 'Semua notifikasi sudah dibaca',
    read: 'Belum ada notifikasi yang dibaca',
};

const PREFERENCES_BY_ROLE: Record<string, { type: string; title: string }[]> = {
    seller: [
        { type: 'order', title: 'Pesanan baru' },
        { type: 'stock', title: 'Stok menipis' },
        { type: 'payment', title: 'Pembayaran pembeli' },
        { type: 'product', title: 'Status produk' },
        { type: 'review', title: 'Ulasan' },
        { type: 'system', title: 'Info sistem' },
    ],
};

const DEFAULT_PREFERENCES = [
    { type: 'order', title: 'Pesanan' },
    { type: 'payment', title: 'Pembayaran' },
    { type: 'product', title: 'Produk' },
    { type: 'review', title: 'Ulasan' },
    { type: 'stock', title: 'Stok' },
    { type: 'system', title: 'Info sistem' },
];

function isToday(iso: string) {
    return new Date(iso).toDateString() === new Date().toDateString();
}

function Group({ label, items }: { label: string; items: Notification[] }) {
    if (items.length === 0) {
        return null;
    }

    return (
        <section className="space-y-1.5">
            <h2 className="px-1 pt-2.5 pb-1 text-[11px] font-bold tracking-wider text-[#94A3B8] uppercase">
                {label}
            </h2>
            {items.map((notification) => (
                <NotificationRow
                    key={notification.key}
                    notification={notification}
                    size="page"
                />
            ))}
        </section>
    );
}

export default function NotificationsPage() {
    const {
        notifications,
        meta,
        filter,
        counts,
        preferences,
        lowStockThreshold,
        auth,
        shoppingMode,
    } = usePage<PageProps>().props;
    const role = auth.user?.role ?? 'buyer';
    const inWorkspace =
        role !== 'buyer' && !(role === 'seller' && shoppingMode === 'buyer');
    const unread = counts.unread ?? 0;

    const selectFilter = (next: string) => {
        router.get(
            notificationsIndex().url,
            next !== 'all' ? { filter: next } : {},
            { preserveScroll: true, preserveState: true },
        );
    };

    const pageUrl = (page: number) =>
        notificationsIndex({
            query: {
                ...(filter !== 'all' ? { filter } : {}),
                ...(page > 1 ? { page } : {}),
            },
        }).url;

    const markAllAsRead = () => {
        router.post(
            `${notificationsIndex().url}/mark-all-as-read`,
            {},
            {
                preserveScroll: true,
                onSuccess: () =>
                    toast.success('Semua notifikasi ditandai sudah dibaca'),
                onError: () =>
                    toast.error('Gagal menandai semua sebagai dibaca'),
            },
        );
    };

    const tabs = TABS.filter(
        (tab) =>
            ['all', 'unread'].includes(tab.key) ||
            (counts[tab.key] ?? 0) > 0 ||
            tab.key === filter,
    );
    const today = notifications.filter((n) => isToday(n.created_at));
    const earlier = notifications.filter((n) => !isToday(n.created_at));
    const preferenceItems = PREFERENCES_BY_ROLE[role] ?? DEFAULT_PREFERENCES;

    return (
        <>
            <Head title="Notifikasi" />

            <WorkspacePage
                className={cn(
                    'md:space-y-5',
                    !inWorkspace && 'mx-auto max-w-6xl',
                )}
            >
                <WorkspaceHeader
                    title="Notifikasi"
                    description={`Semua kabar terbaru di SmeCart · ${unread} belum dibaca`}
                    utilities={inWorkspace}
                    actions={
                        unread > 0 ? (
                            <button
                                type="button"
                                onClick={markAllAsRead}
                                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                <CheckCheck className="size-4" aria-hidden />
                                Tandai semua dibaca
                            </button>
                        ) : undefined
                    }
                />

                <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                    <div className="min-w-0 rounded-[32px] bg-white p-4 sm:p-6">
                        <div
                            role="tablist"
                            aria-label="Filter notifikasi"
                            className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-2.5"
                        >
                            {tabs.map((tab) => {
                                const active = tab.key === filter;

                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={active}
                                        onClick={() => selectFilter(tab.key)}
                                        className={cn(
                                            'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-[7px] text-xs font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                            active
                                                ? 'bg-ink text-white'
                                                : 'bg-canvas text-subtle hover:text-ink',
                                        )}
                                    >
                                        {tab.label}
                                        <span
                                            className={cn(
                                                'text-[11px] font-bold',
                                                active
                                                    ? 'text-[#A5B4FC]'
                                                    : 'text-[#94A3B8]',
                                            )}
                                        >
                                            {counts[tab.key] ?? 0}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {notifications.length > 0 ? (
                            <div className="space-y-1.5">
                                <Group label="Hari ini" items={today} />
                                <Group label="Sebelumnya" items={earlier} />
                            </div>
                        ) : (
                            <div className="flex flex-col items-center px-6 py-16 text-center">
                                <span className="mb-3 grid size-14 place-items-center rounded-full bg-canvas">
                                    <Bell
                                        className="size-6 text-subtle"
                                        aria-hidden
                                    />
                                </span>
                                <p className="text-sm font-bold text-ink">
                                    {EMPTY_LABEL[filter] ??
                                        'Tidak ada notifikasi di kategori ini'}
                                </p>
                                <p className="mt-1 text-xs font-medium text-subtle">
                                    Kabar baru akan muncul di sini.
                                </p>
                            </div>
                        )}

                        {meta.last_page > 1 && (
                            <div className="pt-4">
                                <WorkspacePagination
                                    currentPage={meta.current_page}
                                    lastPage={meta.last_page}
                                    from={meta.from}
                                    to={meta.to}
                                    total={meta.total}
                                    itemLabel="notifikasi"
                                    prevUrl={
                                        meta.current_page > 1
                                            ? pageUrl(meta.current_page - 1)
                                            : null
                                    }
                                    nextUrl={
                                        meta.current_page < meta.last_page
                                            ? pageUrl(meta.current_page + 1)
                                            : null
                                    }
                                />
                            </div>
                        )}
                    </div>

                    <aside className="space-y-4 rounded-[32px] bg-white p-6 xl:sticky xl:top-5">
                        <h2 className="text-base font-bold text-ink">
                            Kabari aku tentang
                        </h2>
                        <NotificationPreferenceList
                            preferences={preferences}
                            items={preferenceItems}
                        />
                        {preferenceItems.some(
                            (item) => item.type === 'stock',
                        ) && (
                            <p className="text-xs font-medium text-subtle">
                                Peringatan stok muncul saat stok produk turun di
                                bawah {lowStockThreshold} unit.
                            </p>
                        )}
                    </aside>
                </div>
            </WorkspacePage>
        </>
    );
}
