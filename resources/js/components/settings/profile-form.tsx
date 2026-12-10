import { Form, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    Camera,
    CheckCircle2,
    Pause,
    Play,
    Store,
    UserRound,
    Lock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import { CloseSemesterDialog } from '@/components/admin-jurusan/close-semester-dialog';
import { ChangePhotoDialog } from '@/components/change-photo-dialog';
import InputError from '@/components/input-error';
import { NotificationPreferenceList } from '@/components/notifications/notification-preference-list';
import { PauseSalesDialog, pauseStatus } from '@/components/pause-sales-dialog';
import { PROFILE_FORM_ID } from '@/layouts/settings/layout';
import { cn } from '@/lib/utils';
import {
    pause as pauseStore,
    resume as resumeStore,
} from '@/routes/seller/store';

export type ProfileContext = {
    class: string | null;
    sales_pause?: { until: string | null; message: string | null } | null;
    open_orders?: number;
    store: { name: string; description: string | null } | null;
    slots: { key: string; label: string; share: number }[] | null;
    payment_methods: string[];
    notifications: Record<string, boolean>;
    up_jurusan?: {
        id: number;
        name: string;
        description?: string | null;
        assigned_since: string | null;
        picket_officer_name?: string | null;
        picket_officer_email?: string | null;
    } | null;
    position?: string | null;
    identity_number?: string | null;
};

const NOTIFICATIONS = [
    { type: 'order', title: 'Pesanan baru', hint: 'Setiap ada pesanan masuk' },
    {
        type: 'stock',
        title: 'Stok menipis',
        hint: 'Saat stok produk hampir habis',
    },
    {
        type: 'payment',
        title: 'Pembayaran',
        hint: 'Bukti transfer & QRIS yang perlu dicek',
    },
    { type: 'review', title: 'Ulasan', hint: 'Ulasan baru dari pembeli' },
];

const PICKET_NOTIFICATIONS = [
    {
        type: 'order',
        title: 'Pesanan masuk & siap diambil',
        hint: 'Kabar saat pembeli membuat pesanan ke UP',
    },
    {
        type: 'stock',
        title: 'Stok menipis & barang titipan',
        hint: 'Notifikasi barang titipan masuk atau stok hampir habis',
    },
    {
        type: 'payment',
        title: 'Verifikasi pembayaran',
        hint: 'Pesanan yang perlu konfirmasi lunas di konter',
    },
];

const PICKET_POS_PREFS_KEY = 'smecart_picket_pos_prefs';
const DEPT_RULES_PREFS_KEY = 'smecart_dept_consignment_rules';

type DeptRulesPrefs = {
    requireApproval: boolean;
    requirePriceApproval: boolean;
    allowExternalSellers: boolean;
    requireFoodPermit: boolean;
};

const DEFAULT_DEPT_RULES: DeptRulesPrefs = {
    requireApproval: true,
    requirePriceApproval: true,
    allowExternalSellers: true,
    requireFoodPermit: true,
};

const DEPT_NOTIFICATIONS = [
    {
        type: 'stock',
        title: 'Pengajuan titipan baru',
        hint: 'Saat seller mengajukan produk untuk dititipkan ke UP Jurusan',
    },
    {
        type: 'order',
        title: 'Laporan harian piket',
        hint: 'Saat petugas piket mengirim laporan tutup hari',
    },
    {
        type: 'payment',
        title: 'Pencairan & komisi',
        hint: 'Notifikasi aktivitas pencairan saldo seller',
    },
];

type PicketPosPrefs = {
    autoOpenReceipt: boolean;
    showQuickCash: boolean;
    remindDailyReport: boolean;
};

const DEFAULT_PICKET_POS_PREFS: PicketPosPrefs = {
    autoOpenReceipt: true,
    showQuickCash: true,
    remindDailyReport: true,
};

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
        return 'PK';
    }

    return parts
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');
}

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

export default function ProfileForm() {
    const page = usePage();
    const { auth } = page.props;
    const { flash, profileContext } = page.props as typeof page.props & {
        flash?: { success?: string; error?: string };
        profileContext?: ProfileContext;
    };
    const user = auth.user;
    const isSeller = user?.role === 'seller';
    const isPicket = user?.role === 'picket_officer';
    const isAdminJurusan = user?.role === 'admin_jurusan';

    const [deptRules, setDeptRules] = useState<DeptRulesPrefs>(() => {
        if (typeof window === 'undefined') {
            return DEFAULT_DEPT_RULES;
        }

        try {
            const raw = window.localStorage.getItem(DEPT_RULES_PREFS_KEY);

            if (!raw) {
                return DEFAULT_DEPT_RULES;
            }

            return {
                ...DEFAULT_DEPT_RULES,
                ...(JSON.parse(raw) as Partial<DeptRulesPrefs>),
            };
        } catch {
            return DEFAULT_DEPT_RULES;
        }
    });

    useEffect(() => {
        if (!isAdminJurusan || typeof window === 'undefined') {
            return;
        }

        try {
            window.localStorage.setItem(
                DEPT_RULES_PREFS_KEY,
                JSON.stringify(deptRules),
            );
        } catch {
            // Abaikan error kuota storage
        }
    }, [isAdminJurusan, deptRules]);
    const [posPrefs, setPosPrefs] = useState<PicketPosPrefs>(() => {
        if (typeof window === 'undefined') {
            return DEFAULT_PICKET_POS_PREFS;
        }

        try {
            const raw = window.localStorage.getItem(PICKET_POS_PREFS_KEY);

            if (!raw) {
                return DEFAULT_PICKET_POS_PREFS;
            }

            return { ...DEFAULT_PICKET_POS_PREFS, ...JSON.parse(raw) };
        } catch {
            return DEFAULT_PICKET_POS_PREFS;
        }
    });

    useEffect(() => {
        if (!isPicket || typeof window === 'undefined') {
            return;
        }

        try {
            window.localStorage.setItem(
                PICKET_POS_PREFS_KEY,
                JSON.stringify(posPrefs),
            );
        } catch {
            // Abaikan error kuota storage
        }
    }, [isPicket, posPrefs]);

    if (!user) {
        return null;
    }

    const store = profileContext?.store ?? null;

    const togglePosPref = (key: keyof PicketPosPrefs) => {
        setPosPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    const toggleDeptRule = (key: keyof DeptRulesPrefs) => {
        setDeptRules((prev) => ({ ...prev, [key]: !prev[key] }));
    };

    if (isAdminJurusan) {
        const up = profileContext?.up_jurusan ?? null;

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
                        <p className="leading-5">
                            {flash.error ?? flash.success}
                        </p>
                    </div>
                )}

                {/* Profil Jurusan (matches Dept Settings in SmeCart.pen) */}
                <section className="space-y-4 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-base font-bold text-ink">
                            Profil jurusan
                        </h2>
                        {up && (
                            <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
                                {up.name}
                            </span>
                        )}
                    </div>

                    <Form
                        {...ProfileController.update.form()}
                        id={PROFILE_FORM_ID}
                        options={{ preserveScroll: true }}
                        className="space-y-4"
                    >
                        {({ errors }) => (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Unit Produksi (UP Jurusan)">
                                    <ReadOnlyValue>
                                        {up?.name ?? 'Belum membuat UP Jurusan'}
                                    </ReadOnlyValue>
                                </Field>
                                <Field label="Deskripsi UP">
                                    <ReadOnlyValue>
                                        {up?.description ||
                                            'Unit produksi jurusan SmeCart'}
                                    </ReadOnlyValue>
                                </Field>
                                <Field
                                    label="Kepala / Admin Jurusan"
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
                                    label="Email kontak"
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
                                    label="Nomor WhatsApp"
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
                                <Field label="Petugas piket aktif">
                                    <ReadOnlyValue>
                                        {up?.picket_officer_name
                                            ? `${up.picket_officer_name} (${up.picket_officer_email})`
                                            : 'Belum ditugaskan'}
                                    </ReadOnlyValue>
                                </Field>
                            </div>
                        )}
                    </Form>
                </section>

                {/* Aturan Titipan */}
                <section
                    id="aturan-titipan"
                    className="scroll-mt-5 space-y-3.5 rounded-[32px] bg-white p-6"
                >
                    <div className="flex items-center justify-between gap-3">
                        <h2 className="text-base font-bold text-ink">
                            Aturan titipan
                        </h2>
                        {up && (
                            <span className="text-xs font-bold text-brand">
                                Berlaku di {up.name}
                            </span>
                        )}
                    </div>

                    <div className="space-y-2.5">
                        {(
                            [
                                {
                                    key: 'requireApproval',
                                    title: 'Setiap produk titipan baru perlu persetujuan saya',
                                    desc: 'Produk yang disetujui baru bisa dijual setelah petugas piket memverifikasi fisik barang',
                                },
                                {
                                    key: 'requirePriceApproval',
                                    title: 'Perubahan harga barang titipan perlu persetujuan',
                                    desc: 'Seller mengajukan harga baru, admin jurusan mengonfirmasi',
                                },
                                {
                                    key: 'allowExternalSellers',
                                    title: 'Terima pengajuan dari seluruh seller sekolah',
                                    desc: 'Siswa dan mitra UMKM sekolah dapat mengajukan titip jual',
                                },
                                {
                                    key: 'requireFoodPermit',
                                    title: 'Wajib cantumkan keterangan & foto produk lengkap',
                                    desc: 'Pengajuan tanpa detail produk yang jelas ditinjau ulang sebelum disetujui',
                                },
                            ] as const
                        ).map((rule) => {
                            const checked = deptRules[rule.key];

                            return (
                                <div
                                    key={rule.key}
                                    className="flex items-center justify-between gap-4 rounded-[20px] bg-[#F8FAFC] px-4 py-3"
                                >
                                    <div className="min-w-0 flex-1 space-y-0.5">
                                        <p className="text-[13px] font-bold text-ink">
                                            {rule.title}
                                        </p>
                                        <p className="text-xs font-medium text-subtle">
                                            {rule.desc}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        role="switch"
                                        aria-checked={checked}
                                        aria-label={rule.title}
                                        onClick={() => toggleDeptRule(rule.key)}
                                        className={cn(
                                            'inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                            checked
                                                ? 'justify-end bg-brand'
                                                : 'justify-start bg-[#CBD5E1]',
                                        )}
                                    >
                                        <span className="size-4 rounded-full bg-white shadow-xs" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* Laporan & Tenggat */}
                <section
                    id="laporan-tenggat"
                    className="scroll-mt-5 space-y-3.5 rounded-[32px] bg-white p-6"
                >
                    <h2 className="text-base font-bold text-ink">
                        Laporan & tenggat
                    </h2>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Field label="Batas laporan harian">
                            <ReadOnlyValue>
                                1 jam setelah shift berakhir
                            </ReadOnlyValue>
                        </Field>
                        <Field label="Komisi standar UP Jurusan">
                            <ReadOnlyValue>
                                10% dari setiap penjualan
                            </ReadOnlyValue>
                        </Field>
                        <Field label="Jadwal pencairan seller">
                            <ReadOnlyValue>Setiap Jumat, 13:00</ReadOnlyValue>
                        </Field>
                    </div>
                </section>

                {/* Notifikasi */}
                <section
                    id="notifikasi"
                    className="scroll-mt-5 space-y-3.5 rounded-[32px] bg-white p-6"
                >
                    <CardHead
                        title="Notifikasi"
                        subtitle="Atur kabar yang kamu terima untuk aktivitas UP Jurusan"
                    />
                    <NotificationPreferenceList
                        preferences={profileContext?.notifications ?? {}}
                        items={DEPT_NOTIFICATIONS}
                        className="space-y-2.5"
                    />
                </section>

                {/* Tutup semester */}
                {up && (
                    <section
                        id="tutup-semester"
                        className="flex scroll-mt-5 flex-col gap-4 rounded-[32px] bg-white p-6 sm:flex-row sm:items-center"
                    >
                        <div className="min-w-0 flex-1 space-y-1">
                            <h2 className="text-base font-bold text-ink">
                                Tutup semester
                            </h2>
                            <p className="text-xs leading-5 font-medium text-subtle">
                                Mengarsipkan semua laporan, mengeluarkan petugas
                                piket, dan mengunci POS sampai ada penugasan
                                baru.
                            </p>
                        </div>
                        <CloseSemesterDialog>
                            <button
                                type="button"
                                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#FEE2E2] px-[18px] text-[13px] font-bold text-[#B91C1C] transition-colors hover:bg-[#FECACA] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                <Lock className="size-4" aria-hidden="true" />
                                Tutup semester
                            </button>
                        </CloseSemesterDialog>
                    </section>
                )}
            </>
        );
    }

    const assignedSinceFormatted = profileContext?.up_jurusan?.assigned_since
        ? new Intl.DateTimeFormat('id-ID', {
              month: 'short',
              year: 'numeric',
          }).format(new Date(profileContext.up_jurusan.assigned_since))
        : null;

    if (isPicket) {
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
                        <p className="leading-5">
                            {flash.error ?? flash.success}
                        </p>
                    </div>
                )}

                {/* Kartu Profil Petugas Piket */}
                <section className="space-y-4 rounded-[32px] bg-white p-6">
                    <div className="flex items-center gap-4">
                        <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-soft font-heading text-xl font-extrabold text-brand">
                            {user.avatar ? (
                                <img
                                    src={user.avatar}
                                    alt=""
                                    className="size-full object-cover"
                                />
                            ) : (
                                getInitials(user.name)
                            )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                            <h2 className="truncate font-heading text-lg font-extrabold text-ink">
                                {user.name}
                            </h2>
                            <p className="text-xs font-medium text-subtle">
                                Petugas Piket
                                {profileContext?.position
                                    ? ` · ${profileContext.position}`
                                    : ''}
                            </p>
                        </div>
                        <ChangePhotoDialog
                            name={user.name}
                            current={user.avatar}
                            subtitle="Dilihat admin dan tampil di akunmu"
                        >
                            <button
                                type="button"
                                className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-canvas px-4 text-xs font-bold text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                <Camera className="size-4" aria-hidden="true" />
                                Ganti foto
                            </button>
                        </ChangePhotoDialog>
                    </div>

                    <Form
                        {...ProfileController.update.form()}
                        id={PROFILE_FORM_ID}
                        options={{ preserveScroll: true }}
                        className="space-y-4"
                    >
                        {({ errors }) => (
                            <div className="grid gap-4 sm:grid-cols-2">
                                <Field
                                    label="Nama lengkap"
                                    htmlFor="name"
                                    error={errors.name}
                                >
                                    <div className="relative">
                                        <input
                                            id="name"
                                            name="name"
                                            defaultValue={user.name}
                                            required
                                            readOnly={Boolean(
                                                profileContext?.identity_number,
                                            )}
                                            autoComplete="name"
                                            placeholder="Nama lengkap"
                                            aria-invalid={Boolean(errors.name)}
                                            className={cn(
                                                'h-11 w-full rounded-full bg-canvas px-4 text-sm font-semibold text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none aria-invalid:ring-2 aria-invalid:ring-[#B91C1C]',
                                                profileContext?.identity_number &&
                                                    'pr-10 text-subtle',
                                            )}
                                        />
                                        {profileContext?.identity_number && (
                                            <Lock
                                                className="pointer-events-none absolute top-1/2 right-4 size-3.5 -translate-y-1/2 text-subtle"
                                                aria-hidden="true"
                                            />
                                        )}
                                    </div>
                                </Field>

                                <Field label="NIP / NIS">
                                    <div className="relative flex h-11 items-center rounded-full bg-canvas px-4 pr-10 text-sm font-semibold text-subtle">
                                        <span>
                                            {profileContext?.identity_number ??
                                                'Belum tertaut data sekolah'}
                                        </span>
                                        <Lock
                                            className="pointer-events-none absolute top-1/2 right-4 size-3.5 -translate-y-1/2 text-subtle"
                                            aria-hidden="true"
                                        />
                                    </div>
                                </Field>

                                <Field
                                    label="Nomor HP (WhatsApp)"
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
                                        className="h-11 w-full rounded-full bg-canvas px-4 text-sm font-semibold text-ink placeholder:font-medium placeholder:text-subtle focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none aria-invalid:ring-2 aria-invalid:ring-[#B91C1C]"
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
                                        className="h-11 w-full rounded-full bg-canvas px-4 text-sm font-semibold text-ink placeholder:font-medium placeholder:text-subtle focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none aria-invalid:ring-2 aria-invalid:ring-[#B91C1C]"
                                    />
                                </Field>
                            </div>
                        )}
                    </Form>

                    {profileContext?.identity_number && (
                        <p className="text-xs font-medium text-subtle">
                            Nama dan NIP / NIS berasal dari data sekolah.
                            Hubungi admin (TU) jika perlu perubahan.
                        </p>
                    )}
                </section>

                {/* Baris Bawah: Tugas & Outlet + Preferensi POS & Notifikasi */}
                <div className="grid gap-[18px] md:grid-cols-2">
                    <section
                        id="tugas-outlet"
                        className="scroll-mt-5 space-y-4 rounded-[32px] bg-white p-6"
                    >
                        <CardHead
                            title="Tugas & outlet"
                            subtitle="Diatur oleh admin jurusan"
                        />

                        <div className="flex items-center gap-3.5 rounded-[24px] bg-canvas p-4">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-ink">
                                <Store className="size-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-ink">
                                    {profileContext?.up_jurusan?.name ??
                                        'Belum ditugaskan ke UP Jurusan'}
                                </p>
                                <p className="mt-0.5 text-xs font-medium text-subtle">
                                    {assignedSinceFormatted
                                        ? `Terdaftar sejak ${assignedSinceFormatted}`
                                        : 'Penugasan aktif'}
                                </p>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <p className="text-xs font-semibold text-subtle">
                                Hari piket
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {(
                                    ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'] as const
                                ).map((day) => (
                                    <span
                                        key={day}
                                        className="inline-flex h-8 items-center rounded-full bg-ink px-3.5 text-xs font-bold text-white"
                                    >
                                        {day}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <p className="text-xs font-semibold text-subtle">
                                    Mulai shift
                                </p>
                                <div className="flex h-10 items-center justify-between rounded-full bg-canvas px-4 text-xs font-bold text-ink">
                                    <span>07:00</span>
                                    <Lock
                                        className="size-3 text-subtle"
                                        aria-hidden="true"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <p className="text-xs font-semibold text-subtle">
                                    Selesai shift
                                </p>
                                <div className="flex h-10 items-center justify-between rounded-full bg-canvas px-4 text-xs font-bold text-ink">
                                    <span>14:00</span>
                                    <Lock
                                        className="size-3 text-subtle"
                                        aria-hidden="true"
                                    />
                                </div>
                            </div>
                        </div>
                    </section>

                    <section
                        id="preferensi-pos"
                        className="scroll-mt-5 space-y-5 rounded-[32px] bg-white p-6"
                    >
                        <CardHead
                            title="Preferensi POS"
                            subtitle="Pengaturan kasir dan notifikasi piket"
                        />

                        <ul className="space-y-3.5">
                            {(
                                [
                                    {
                                        key: 'autoOpenReceipt',
                                        title: 'Tampilkan nota setelah transaksi',
                                        hint: 'Munculkan tautan cetak nota setelah jual tunai',
                                    },
                                    {
                                        key: 'showQuickCash',
                                        title: 'Tombol uang cepat di kasir POS',
                                        hint: 'Pintasan nominal uang tunai saat checkout',
                                    },
                                    {
                                        key: 'remindDailyReport',
                                        title: 'Ingatkan kirim laporan harian',
                                        hint: 'Tampilkan banner pengingat di dashboard piket',
                                    },
                                ] as const
                            ).map((pref) => {
                                const enabled = posPrefs[pref.key];
                                const switchId = `pos-pref-${pref.key}`;

                                return (
                                    <li
                                        key={pref.key}
                                        className="flex items-center gap-3"
                                    >
                                        <label
                                            htmlFor={switchId}
                                            className="min-w-0 flex-1"
                                        >
                                            <span className="block text-[13px] font-semibold text-ink">
                                                {pref.title}
                                            </span>
                                            <span className="block text-[11px] font-medium text-subtle">
                                                {pref.hint}
                                            </span>
                                        </label>
                                        <button
                                            id={switchId}
                                            type="button"
                                            role="switch"
                                            aria-checked={enabled}
                                            onClick={() =>
                                                togglePosPref(pref.key)
                                            }
                                            className={cn(
                                                'relative inline-flex h-6 w-10 shrink-0 items-center rounded-full p-[3px] transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none',
                                                enabled
                                                    ? 'bg-brand'
                                                    : 'bg-line',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'size-[18px] rounded-full bg-white transition-transform',
                                                    enabled
                                                        ? 'translate-x-4'
                                                        : 'translate-x-0',
                                                )}
                                            />
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>

                        <div className="space-y-2">
                            <p className="text-xs font-semibold text-subtle">
                                Tombol uang cepat
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                                {['Pas', '10rb', '20rb', '50rb', '100rb'].map(
                                    (chip) => (
                                        <span
                                            key={chip}
                                            className="inline-flex h-8 items-center rounded-full bg-canvas px-3 text-xs font-bold text-ink"
                                        >
                                            {chip}
                                        </span>
                                    ),
                                )}
                            </div>
                        </div>

                        <div
                            id="notifikasi"
                            className="scroll-mt-5 border-t border-line/60 pt-4"
                        >
                            <p className="mb-3 text-xs font-bold text-ink">
                                Notifikasi piket
                            </p>
                            <NotificationPreferenceList
                                preferences={
                                    profileContext?.notifications ?? {}
                                }
                                items={PICKET_NOTIFICATIONS}
                                className="space-y-3"
                            />
                        </div>
                    </section>
                </div>
            </>
        );
    }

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
                    <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-soft text-brand">
                        {user.avatar ? (
                            <img
                                src={user.avatar}
                                alt=""
                                className="size-full object-cover"
                            />
                        ) : isSeller ? (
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
                    <ChangePhotoDialog
                        kind={isSeller ? 'logo' : 'photo'}
                        name={isSeller ? (store?.name ?? user.name) : user.name}
                        current={user.avatar}
                        subtitle={
                            isSeller
                                ? 'Tampil di halaman produk dan chat toko'
                                : 'Tampil di akun SmeCart kamu'
                        }
                    >
                        <button
                            type="button"
                            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-canvas px-4 text-xs font-bold text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <Camera className="size-4" aria-hidden="true" />
                            {isSeller ? 'Ganti logo' : 'Ganti foto'}
                        </button>
                    </ChangePhotoDialog>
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
                <section className="flex flex-col gap-4 rounded-[32px] bg-white p-6 sm:flex-row sm:items-center sm:justify-between">
                    <CardHead
                        title={
                            profileContext?.sales_pause
                                ? 'Toko sedang dijeda'
                                : 'Toko sedang buka'
                        }
                        subtitle={
                            profileContext?.sales_pause
                                ? pauseStatus(profileContext.sales_pause)
                                : 'Jeda sementara saat ujian, libur, atau stok belum siap'
                        }
                    />
                    {profileContext?.sales_pause ? (
                        <button
                            type="button"
                            onClick={() =>
                                router.delete(resumeStore().url, {
                                    preserveScroll: true,
                                })
                            }
                            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-ink px-4 text-xs font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <Play className="size-4" aria-hidden="true" />
                            Buka toko lagi
                        </button>
                    ) : (
                        <PauseSalesDialog
                            title={`Jeda ${store?.name ?? 'toko'}?`}
                            description="Pembeli tidak bisa memesan selama toko dijeda"
                            durations={[
                                { value: 'today', label: 'Hari ini saja' },
                                { value: 'date', label: 'Sampai tanggal' },
                                { value: 'manual', label: 'Sampai saya buka' },
                            ]}
                            messageLabel="Pesan untuk pembeli"
                            messagePlaceholder="Contoh: Libur ujian, buka lagi Senin!"
                            notice={
                                profileContext?.open_orders
                                    ? `${profileContext.open_orders} pesanan yang sedang berjalan tetap diselesaikan seperti biasa.`
                                    : undefined
                            }
                            submitLabel="Jeda toko"
                            url={pauseStore().url}
                        >
                            <button
                                type="button"
                                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-canvas px-4 text-xs font-bold text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                <Pause className="size-4" aria-hidden="true" />
                                Jeda toko
                            </button>
                        </PauseSalesDialog>
                    )}
                </section>
            )}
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
                        <div id="notifikasi" className="scroll-mt-5">
                            <NotificationPreferenceList
                                preferences={
                                    profileContext?.notifications ?? {}
                                }
                                items={NOTIFICATIONS}
                                className="space-y-2.5"
                            />
                        </div>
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
