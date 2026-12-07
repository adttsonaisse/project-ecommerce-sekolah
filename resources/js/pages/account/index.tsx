import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Head, router, usePage } from '@inertiajs/react';
import { Bell, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useState } from 'react';
import { AccountHeader } from '@/components/account/account-header';
import type { AccountSummary } from '@/components/account/account-menu-config';
import { MenuGroup } from '@/components/account/menu-group';
import { OrderStatusStrip } from '@/components/account/order-status-strip';
import { ShopShortcuts } from '@/components/account/shop-shortcuts';
import { logout } from '@/routes';
import { edit as securityEdit } from '@/routes/security';
import type { Auth } from '@/types';
import ProfileDetail from './profile-detail';

type PageProps = {
    auth: Auth;
} & SharedPageProps;

export default function AccountIndex({
    accountSummary,
}: {
    accountSummary: AccountSummary;
}) {
    const { auth } = usePage<PageProps>().props;
    const url = usePage().url;
    const isDetail =
        new URLSearchParams(url.split('?')[1] ?? '').get('section') ===
        'profil';
    const [loggingOut, setLoggingOut] = useState(false);
    const user = auth.user;

    if (!user) {
        return null;
    }

    const openDetail = () =>
        router.get(
            '/settings/profile',
            { section: 'profil' },
            { preserveState: true, preserveScroll: false },
        );

    if (isDetail) {
        return (
            <>
                <Head title="Profil Saya" />
                <ProfileDetail />
            </>
        );
    }

    return (
        <>
            <Head title="Akun Saya" />
            <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 sm:px-6">
                <h1 className="font-heading text-2xl font-semibold tracking-[-0.025em] text-[#1d1d1f] sm:text-3xl">
                    Akun Saya
                </h1>

                <AccountHeader
                    name={user.name}
                    email={user.email}
                    phone={user.phone}
                    avatar={user.avatar}
                    onOpen={openDetail}
                />

                <ShopShortcuts summary={accountSummary} />

                <OrderStatusStrip summary={accountSummary} />

                <MenuGroup
                    title="Pengaturan Akun"
                    items={[
                        {
                            key: 'profil',
                            label: 'Profil Saya',
                            description: 'Nama lengkap, email, dan WhatsApp',
                            icon: UserRound,
                            onClick: openDetail,
                        },
                        {
                            key: 'keamanan',
                            label: 'Keamanan & Kata Sandi',
                            description:
                                'Ubah kata sandi dan verifikasi dua langkah',
                            icon: ShieldCheck,
                            href: securityEdit(),
                        },
                        {
                            key: 'notifikasi',
                            label: 'Preferensi Notifikasi',
                            description: 'Atur pemberitahuan pesanan dan email',
                            icon: Bell,
                            href: '/notifications/preferences',
                        },
                    ]}
                />

                <MenuGroup
                    title="Sesi"
                    items={[
                        {
                            key: 'keluar',
                            label: loggingOut ? 'Keluar...' : 'Keluar',
                            description: 'Akhiri sesi masuk di perangkat ini',
                            icon: LogOut,
                            tone: 'danger',
                            onClick: () => {
                                if (loggingOut) {
                                    return;
                                }

                                router.flushAll();
                                setLoggingOut(true);
                                router.post(
                                    logout().url,
                                    {},
                                    {
                                        onFinish: () => setLoggingOut(false),
                                    },
                                );
                            },
                        },
                    ]}
                />
            </div>
        </>
    );
}
