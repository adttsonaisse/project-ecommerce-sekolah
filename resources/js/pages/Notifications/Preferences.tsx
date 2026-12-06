import type { PageProps as SharedPageProps } from '@inertiajs/core';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Boxes,
    CheckCircle2,
    CreditCard,
    Gift,
    Info,
    Loader2,
    Package,
    ShoppingCart,
    Star,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { toast } from 'sonner';
import { NotificationEmptyState } from '@/components/notifications/NotificationEmptyState';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { index as notificationsIndex } from '@/routes/notifications';
import type { NotificationTypeStyle } from '@/types/notification';
import { NOTIFICATION_TYPE_STYLE } from '@/types/notification';
import type {
    NotificationPreferenceType,
    NotificationPreferencesPageProps,
} from '@/types/notifications';

type PreferencesPageProps = SharedPageProps & NotificationPreferencesPageProps;

interface PreferencesFormData {
    preferences: Record<string, { in_app_enabled: boolean }>;
}

interface PreferenceMeta {
    label: string;
    description: string;
    icon: LucideIcon;
}

const PREFERENCE_ORDER: NotificationPreferenceType[] = [
    'order',
    'stock',
    'product',
    'review',
    'payment',
    'system',
    'promotion',
];

const PREFERENCE_META: Record<NotificationPreferenceType, PreferenceMeta> = {
    order: {
        label: 'Pesanan',
        description:
            'Status pesanan kamu, mulai dari pembayaran, pengiriman, sampai selesai.',
        icon: ShoppingCart,
    },
    stock: {
        label: 'Stok',
        description: 'Peringatan saat stok produk menipis atau habis.',
        icon: Boxes,
    },
    product: {
        label: 'Produk',
        description: 'Persetujuan dan pembaruan info produk.',
        icon: Package,
    },
    review: {
        label: 'Ulasan',
        description: 'Ulasan dan penilaian baru untuk produk.',
        icon: Star,
    },
    payment: {
        label: 'Pembayaran',
        description: 'Konfirmasi pembayaran dan status transaksi.',
        icon: CreditCard,
    },
    system: {
        label: 'Sistem',
        description: 'Pengumuman penting dan info pemeliharaan aplikasi.',
        icon: Info,
    },
    promotion: {
        label: 'Promosi',
        description: 'Promo, diskon, dan penawaran menarik dari EduCart.',
        icon: Gift,
    },
};

function toBoolean(value: boolean | number | undefined): boolean {
    return value === true || value === 1;
}

function buildInitialPreferences(
    preferences:
        | Record<string, { in_app_enabled?: boolean | number } | undefined>
        | undefined,
): PreferencesFormData['preferences'] {
    const initial: PreferencesFormData['preferences'] = {};

    for (const type of PREFERENCE_ORDER) {
        initial[type] = {
            in_app_enabled: toBoolean(
                preferences?.[type]?.in_app_enabled ?? true,
            ),
        };
    }

    return initial;
}

function preferenceStyle(type: string): NotificationTypeStyle {
    return (
        (NOTIFICATION_TYPE_STYLE as Record<string, NotificationTypeStyle>)[
            type
        ] ?? NOTIFICATION_TYPE_STYLE.system
    );
}

const PREFS_FORM_ID = 'notification-preferences-form';

export default function NotificationPreferencesPage() {
    const { props } = usePage<PreferencesPageProps>();
    const [submitFailed, setSubmitFailed] = useState(false);

    const form = useForm<PreferencesFormData>({
        preferences: buildInitialPreferences(props.preferences),
    });

    const entries = PREFERENCE_ORDER.filter((type) =>
        Object.hasOwn(form.data.preferences, type),
    );

    const handleToggle = (type: string, value: boolean) => {
        setSubmitFailed(false);
        form.setData('preferences', {
            ...form.data.preferences,
            [type]: { in_app_enabled: value },
        });
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (form.processing) {
            return;
        }

        setSubmitFailed(false);

        form.put('/notifications/preferences', {
            preserveScroll: true,
            onSuccess: () => {
                toast.success('Pengaturan notifikasi disimpan');
            },
            onError: () => {
                setSubmitFailed(true);
                toast.error(
                    'Gagal menyimpan. Periksa koneksimu lalu coba lagi.',
                );
            },
        });
    };

    return (
        <>
            <Head title="Pengaturan Notifikasi" />

            <div className="mx-auto w-full max-w-3xl space-y-5 px-4 py-6 pb-28 sm:px-6 lg:pb-10">
                <header className="space-y-3 border-b border-slate-200 pb-5">
                    <Button
                        asChild
                        variant="ghost"
                        className="-ml-2 w-fit text-slate-700 hover:bg-slate-100"
                    >
                        <Link href={notificationsIndex().url}>
                            <ArrowLeft className="size-4" aria-hidden="true" />
                            Kembali ke Notifikasi
                        </Link>
                    </Button>
                    <div>
                        <h1 className="font-heading text-2xl font-bold tracking-tight text-slate-900">
                            Pengaturan Notifikasi
                        </h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Atur jenis pemberitahuan yang ingin kamu terima di
                            EduCart.
                        </p>
                    </div>
                </header>

                {entries.length === 0 ? (
                    <NotificationEmptyState
                        title="Belum ada pengaturan notifikasi"
                        description="Pengaturanmu belum dapat dimuat saat ini. Muat ulang halaman untuk mencoba lagi."
                        ctaLabel="Muat Ulang"
                        ctaHref="/notifications/preferences"
                    />
                ) : (
                    <form
                        id={PREFS_FORM_ID}
                        onSubmit={handleSubmit}
                        className="space-y-4"
                    >
                        <Alert className="border-[#C7DEF9] bg-[#EDF4FC]">
                            <Info
                                className="size-4 text-[#004999]"
                                aria-hidden="true"
                            />
                            <AlertTitle className="text-slate-900">
                                Notifikasi di dalam aplikasi (in-app)
                            </AlertTitle>
                            <AlertDescription className="text-slate-700">
                                Pengaturan ini mengatur pemberitahuan yang
                                tampil di lonceng notifikasi EduCart.
                            </AlertDescription>
                        </Alert>

                        {submitFailed && (
                            <Alert variant="destructive">
                                <Info className="size-4" aria-hidden="true" />
                                <AlertTitle>
                                    Gagal menyimpan perubahan
                                </AlertTitle>
                                <AlertDescription>
                                    Periksa koneksi internetmu lalu tekan Coba
                                    Lagi.
                                </AlertDescription>
                                <div className="col-start-2 mt-2">
                                    <Button
                                        type="submit"
                                        size="sm"
                                        variant="outline"
                                        disabled={form.processing}
                                        className="border-rose-200 bg-white text-[#991B1B]"
                                    >
                                        {form.processing ? (
                                            <Loader2 className="size-4 animate-spin" />
                                        ) : null}
                                        Coba Lagi
                                    </Button>
                                </div>
                            </Alert>
                        )}

                        <div
                            className="overflow-hidden rounded-2xl border border-slate-200 bg-white"
                            aria-busy={form.processing}
                        >
                            <ul className="divide-y divide-slate-100">
                                {entries.map((type) => {
                                    const meta = PREFERENCE_META[type];
                                    const MetaIcon = meta.icon;
                                    const style = preferenceStyle(type);
                                    const enabled =
                                        form.data.preferences[type]
                                            ?.in_app_enabled ?? true;
                                    const error =
                                        form.errors[
                                            `preferences.${type}.in_app_enabled` as keyof typeof form.errors
                                        ];

                                    return (
                                        <li
                                            key={type}
                                            className={cn(
                                                'px-4 py-3.5 sm:px-6',
                                                form.processing && 'opacity-60',
                                            )}
                                        >
                                            <div className="flex items-center gap-3.5">
                                                <span
                                                    className="flex size-11 shrink-0 items-center justify-center rounded-xl"
                                                    style={{
                                                        backgroundColor:
                                                            style.iconBg,
                                                        color: style.iconColor,
                                                    }}
                                                    aria-hidden="true"
                                                >
                                                    <MetaIcon className="size-5" />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block text-sm font-semibold text-slate-900">
                                                        {meta.label}
                                                    </span>
                                                    <span className="mt-0.5 block text-sm leading-5 text-slate-600">
                                                        {meta.description}
                                                    </span>
                                                </span>
                                                <button
                                                    type="button"
                                                    role="switch"
                                                    aria-checked={enabled}
                                                    aria-label={meta.label}
                                                    disabled={form.processing}
                                                    onClick={() =>
                                                        handleToggle(
                                                            type,
                                                            !enabled,
                                                        )
                                                    }
                                                    className="flex min-h-11 min-w-12 shrink-0 items-center justify-end rounded-xl focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none disabled:cursor-not-allowed"
                                                >
                                                    <span
                                                        className={cn(
                                                            'inline-flex h-7 w-12 items-center rounded-full px-1 transition-colors duration-150',
                                                            enabled
                                                                ? 'justify-end bg-[#0059B8]'
                                                                : 'justify-start bg-slate-300',
                                                        )}
                                                    >
                                                        <span className="size-5 rounded-full bg-white shadow" />
                                                    </span>
                                                </button>
                                            </div>
                                            {typeof error === 'string' &&
                                                error.length > 0 && (
                                                    <p
                                                        role="alert"
                                                        className="pt-2 pl-14 text-sm text-[#991B1B]"
                                                    >
                                                        {error}
                                                    </p>
                                                )}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>

                        <div className="hidden items-center justify-between gap-3 pt-2 lg:flex">
                            {form.recentlySuccessful && !form.processing ? (
                                <p
                                    role="status"
                                    className="flex items-center gap-1.5 text-sm font-semibold text-[#166534]"
                                >
                                    <CheckCircle2
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Perubahan tersimpan
                                </p>
                            ) : (
                                <span />
                            )}
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? (
                                    <>
                                        <Loader2 className="size-4 animate-spin" />
                                        Menyimpan...
                                    </>
                                ) : (
                                    'Simpan Perubahan'
                                )}
                            </Button>
                        </div>
                    </form>
                )}
            </div>

            {entries.length > 0 && (
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur-sm lg:hidden">
                    <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
                        {form.recentlySuccessful && !form.processing ? (
                            <p
                                role="status"
                                className="flex items-center gap-1.5 text-xs font-semibold text-[#166534]"
                            >
                                <CheckCircle2
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Tersimpan
                            </p>
                        ) : (
                            <span className="text-xs font-medium text-slate-600">
                                Perubahan belum disimpan
                            </span>
                        )}
                        <Button
                            type="submit"
                            form={PREFS_FORM_ID}
                            disabled={form.processing}
                        >
                            {form.processing ? 'Menyimpan...' : 'Simpan'}
                        </Button>
                    </div>
                </div>
            )}
        </>
    );
}

NotificationPreferencesPage.layout = {
    hideBottomNav: true,
};
