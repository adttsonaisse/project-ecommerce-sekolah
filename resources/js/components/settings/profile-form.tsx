import { Form, Link, usePage } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, Store, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import InputError from '@/components/input-error';
import { PROFILE_FORM_ID } from '@/layouts/settings/layout';
import { cn } from '@/lib/utils';

export type ProfileContext = {
    class: string | null;
    store: { name: string; description: string | null } | null;
    slots: { key: string; label: string; share: number }[] | null;
    payment_methods: string[];
};

const roleLabels: Record<string, string> = {
    admin: 'Super Admin',
    admin_jurusan: 'Admin Jurusan',
    seller: 'Seller',
    buyer: 'Pembeli',
    picket_officer: 'Petugas Piket',
};

const NOTIFICATIONS = [
    { title: 'Pesanan baru', hint: 'Setiap ada pesanan masuk' },
    { title: 'Stok menipis', hint: 'Saat stok produk hampir habis' },
    { title: 'Pesan pembeli', hint: 'Balasan dari chat pesanan' },
    { title: 'Pembayaran', hint: 'Bukti transfer & QRIS yang perlu dicek' },
];

const fieldClass =
    'w-full rounded-[16px] border-0 bg-canvas px-4 py-3 text-sm font-semibold text-ink placeholder:font-medium placeholder:text-subtle focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none aria-invalid:ring-2 aria-invalid:ring-[#B91C1C]';

function Field({
    label,
    htmlFor,
    hint,
    error,
    children,
    className,
}: {
    label: string;
    htmlFor?: string;
    hint?: string;
    error?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className={cn('grid min-w-0 gap-1.5', className)}>
            <label
                htmlFor={htmlFor}
                className="text-xs font-semibold text-subtle"
            >
                {label}
            </label>
            {children}
            {hint && !error && (
                <p className="text-[11px] font-medium text-subtle">{hint}</p>
            )}
            <InputError message={error} />
        </div>
    );
}

function ReadOnlyValue({ children }: { children: ReactNode }) {
    return (
        <div className={cn(fieldClass, 'min-h-12 leading-6')}>{children}</div>
    );
}

function CardHead({ title, subtitle }: { title: string; subtitle: string }) {
    return (
        <div className="space-y-0.5">
            <h2 className="text-base font-extrabold text-ink">{title}</h2>
            <p className="text-xs font-medium text-subtle">{subtitle}</p>
        </div>
    );
}

/** Notifications always reach the seller; the switch shows that state. */
function LockedSwitch() {
    return (
        <span
            className="relative inline-flex h-6 w-10 shrink-0 items-center rounded-full bg-brand"
            role="img"
            aria-label="Selalu aktif"
            title="Selalu aktif"
        >
            <span className="absolute right-0.5 size-5 rounded-full bg-white" />
        </span>
    );
}

export default function ProfileForm() {
    const page = usePage();
    const { auth } = page.props;
    const { flash, profileContext } = page.props as typeof page.props & {
        flash?: { success?: string; error?: string };
        profileContext?: ProfileContext;
    };
    const user = auth.user;

    if (!user) {
        return null;
    }

    const isSeller = user.role === 'seller';
    const store = profileContext?.store ?? null;
    const roleLabel = roleLabels[user.role] ?? user.role;

    return (
        <>
            {(flash?.success || flash?.error) && (
                <div
                    className={cn(
                        'flex items-start gap-3 rounded-[24px] px-4 py-3 text-sm font-semibold',
                        flash.error
                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                            : 'bg-[#DCFCE7] text-[#15803D]',
                    )}
                    role="status"
                    aria-live="polite"
                >
                    {flash.error ? (
                        <AlertCircle className="mt-0.5 size-4 shrink-0" />
                    ) : (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                    )}
                    <p className="leading-5">{flash.error ?? flash.success}</p>
                </div>
            )}

            <section className="space-y-3.5 rounded-[32px] bg-white p-[22px]">
                <div className="flex items-center gap-4">
                    <div className="grid size-16 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                        {isSeller ? (
                            <Store className="size-[26px]" aria-hidden />
                        ) : (
                            <UserRound className="size-[26px]" aria-hidden />
                        )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                        <h2 className="truncate text-base font-extrabold text-ink">
                            {isSeller ? 'Profil toko' : 'Profil akun'}
                        </h2>
                        <p className="text-xs font-medium text-subtle">
                            {isSeller
                                ? 'Tampil untuk pembeli di etalase SmeCart'
                                : 'Nama dan kontak yang dipakai di SmeCart'}
                        </p>
                    </div>
                    <span className="hidden shrink-0 items-center rounded-full bg-canvas px-4 py-2.5 text-xs font-bold text-ink sm:inline-flex">
                        {roleLabel}
                    </span>
                </div>

                <Form
                    {...ProfileController.update.form()}
                    id={PROFILE_FORM_ID}
                    options={{ preserveScroll: true }}
                    className="space-y-3.5"
                >
                    {({ errors }) => (
                        <>
                            <div className="grid gap-4 sm:grid-cols-2">
                                {isSeller && (
                                    <Field label="Nama toko">
                                        <ReadOnlyValue>
                                            {store?.name ??
                                                'Belum ada nama toko'}
                                        </ReadOnlyValue>
                                    </Field>
                                )}
                                <Field
                                    label={
                                        isSeller
                                            ? 'Nama pemilik'
                                            : 'Nama lengkap'
                                    }
                                    htmlFor="name"
                                    error={errors.name}
                                >
                                    <input
                                        id="name"
                                        name="name"
                                        defaultValue={user.name}
                                        required
                                        autoComplete="name"
                                        placeholder="Nama lengkap"
                                        aria-invalid={Boolean(errors.name)}
                                        className={fieldClass}
                                    />
                                </Field>
                                <Field
                                    label="Email"
                                    htmlFor="email"
                                    error={errors.email}
                                >
                                    <input
                                        id="email"
                                        type="email"
                                        name="email"
                                        defaultValue={user.email}
                                        required
                                        autoComplete="username"
                                        placeholder="Alamat email"
                                        aria-invalid={Boolean(errors.email)}
                                        className={fieldClass}
                                    />
                                </Field>
                                <Field
                                    label="Kontak (WhatsApp)"
                                    htmlFor="phone"
                                    error={errors.phone}
                                >
                                    <input
                                        id="phone"
                                        type="tel"
                                        name="phone"
                                        defaultValue={user.phone ?? ''}
                                        autoComplete="tel"
                                        inputMode="tel"
                                        placeholder="08xxxxxxxxxx"
                                        aria-invalid={Boolean(errors.phone)}
                                        className={fieldClass}
                                    />
                                </Field>
                                {!isSeller && profileContext?.class && (
                                    <Field label="Kelas">
                                        <ReadOnlyValue>
                                            {profileContext.class}
                                        </ReadOnlyValue>
                                    </Field>
                                )}
                            </div>

                            {isSeller && (
                                <Field
                                    label="Deskripsi"
                                    hint={
                                        profileContext?.class
                                            ? `Kelas ${profileContext.class}`
                                            : undefined
                                    }
                                >
                                    <ReadOnlyValue>
                                        {store?.description ||
                                            'Belum ada deskripsi toko.'}
                                    </ReadOnlyValue>
                                </Field>
                            )}
                        </>
                    )}
                </Form>
            </section>

            {isSeller && (
                <div className="grid gap-[18px] md:grid-cols-2">
                    <section
                        id="jam"
                        className="scroll-mt-5 space-y-3.5 rounded-[32px] bg-white p-6"
                    >
                        <CardHead
                            title="Jam istirahat & bel"
                            subtitle="Pesanan diambil saat jam istirahat sekolah"
                        />
                        <ul className="space-y-2">
                            {(profileContext?.slots ?? []).map((slot) => {
                                const [name, time] = slot.label.split(' · ');

                                return (
                                    <li
                                        key={slot.key}
                                        className="flex items-center gap-3 rounded-full bg-canvas py-2.5 pr-2.5 pl-[18px]"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-[13px] font-bold text-ink">
                                                {name}
                                            </p>
                                            <p className="truncate text-[11px] font-medium text-subtle">
                                                {time}
                                            </p>
                                        </div>
                                        <span
                                            className={cn(
                                                'shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold',
                                                slot.share > 0
                                                    ? 'bg-brand-soft text-[#4338CA]'
                                                    : 'bg-white text-subtle',
                                            )}
                                        >
                                            {slot.share}% pesanan
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                        <p className="text-[11px] font-medium text-subtle">
                            Jadwal mengikuti bel sekolah · porsi dihitung dari
                            pesanan bulan ini.
                        </p>
                    </section>

                    <section
                        id="pembayaran"
                        className="scroll-mt-5 space-y-3.5 rounded-[32px] bg-white p-6"
                    >
                        <CardHead
                            title="Pembayaran & notifikasi"
                            subtitle="Ke mana uang penjualan masuk dan kabar yang kamu terima"
                        />
                        <Field label="Metode pembayaran pembeli">
                            <ReadOnlyValue>
                                {(profileContext?.payment_methods ?? []).join(
                                    ' · ',
                                )}
                            </ReadOnlyValue>
                        </Field>
                        <ul id="notifikasi" className="scroll-mt-5 space-y-2.5">
                            {NOTIFICATIONS.map((item) => (
                                <li
                                    key={item.title}
                                    className="flex items-center gap-3"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[13px] font-bold text-ink">
                                            {item.title}
                                        </p>
                                        <p className="text-[11px] font-medium text-subtle">
                                            {item.hint}
                                        </p>
                                    </div>
                                    <LockedSwitch />
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>
            )}

            {user.role === 'buyer' && (
                <section className="flex flex-col gap-4 rounded-[32px] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
                    <CardHead
                        title="Ajukan jadi seller"
                        subtitle="Admin meninjau data toko sebelum akunmu berubah menjadi seller."
                    />
                    <Link
                        href="/seller-application"
                        className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-ink px-[18px] text-[13px] font-bold text-white"
                    >
                        Buka pengajuan
                    </Link>
                </section>
            )}
        </>
    );
}
