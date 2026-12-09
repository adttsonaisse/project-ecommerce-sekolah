import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Head, router, usePage } from '@inertiajs/react';
import { Bell, LogOut, ShieldCheck, UserRound } from 'lucide-react';
import { useState } from 'react';
import { AccountHeader } from '@/components/account/account-header';
import type { AccountSummary } from '@/components/account/account-menu-config';
import { MenuGroup } from '@/components/account/menu-group';
import { OrderStatusStrip } from '@/components/account/order-status-strip';
import { ShopShortcuts } from '@/components/account/shop-shortcuts';
import { BuyerPage, BuyerPageTitle } from '@/components/buyer/buyer-page';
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

    const handleLogout = () => {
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
    };

    return (
        <>
            <Head title="Akun Saya" />
            <BuyerPage>
                <BuyerPageTitle
                    title="Akun Saya"
                    subtitle="Profil, pesanan, dan pengaturan akunmu"
                />

                <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
                    <div className="flex min-w-0 flex-col gap-4">
                        <AccountHeader
                            name={user.name}
                            email={user.email}
                            phone={user.phone}
                            avatar={user.avatar}
                            onOpen={openDetail}
                        />

                        <ShopShortcuts summary={accountSummary} />

                        <OrderStatusStrip summary={accountSummary} />
                    </div>

                    <div className="flex min-w-0 flex-col gap-4">
                        <MenuGroup
                            title="Profil"
                            items={[
                                {
                                    key: 'profil',
                                    label: 'Info pribadi',
                                    description:
                                        'Nama lengkap, email, dan WhatsApp',
                                    icon: UserRound,
                                    onClick: openDetail,
                                },
                            ]}
                        />

                        <MenuGroup
                            title="Lainnya"
                            items={[
                                {
                                    key: 'notifikasi',
                                    label: 'Preferensi notifikasi',
                                    description:
                                        'Atur pemberitahuan pesanan dan email',
                                    icon: Bell,
                                    href: '/notifications/preferences',
                                },
                                {
                                    key: 'keamanan',
                                    label: 'Privasi & keamanan',
                                    description:
                                        'Ubah kata sandi dan verifikasi dua langkah',
                                    icon: ShieldCheck,
                                    href: securityEdit(),
                                },
                            ]}
                        />

                        <button
                            type="button"
                            onClick={handleLogout}
                            disabled={loggingOut}
                            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FEE2E2] text-sm font-bold text-[#B91C1C] transition-colors hover:bg-[#FECACA] focus-visible:ring-2 focus-visible:ring-[#B91C1C] focus-visible:outline-none disabled:opacity-60"
                        >
                            <LogOut className="size-4" aria-hidden="true" />
                            {loggingOut ? 'Keluar...' : 'Keluar'}
                        </button>
                    </div>
                </div>
            </BuyerPage>
        </>
    );
}
