import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    Eye,
    EyeOff,
    KeyRound,
    LogOut,
    Package,
    Receipt,
    UserPen,
} from 'lucide-react';
import { useState } from 'react';
import { EditScheduleDialog } from '@/components/admin-jurusan/edit-schedule-dialog';
import type { ScheduleDay } from '@/components/admin-jurusan/edit-schedule-dialog';
import {
    EditAccountDrawer,
    PICKET_FEATURES,
    SignOutEverywhereDialog,
} from '@/components/admin-jurusan/officer-account-dialogs';
import type {
    OfficerAccount,
    PicketFeature,
} from '@/components/admin-jurusan/officer-account-dialogs';
import InputError from '@/components/input-error';
import { ResetPasswordDialog } from '@/components/reset-password-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspaceSection,
} from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { password as officerPassword } from '@/routes/admin-jurusan/officers';

type UpJurusan = {
    id: number;
    name: string;
    description: string | null;
    picket_officers: { id: number; name: string; email: string }[];
};

type PicketStats = {
    class_name: string | null;
    identity_number: string | null;
    active_since: string | null;
    reports_count: number;
    sales_total: number;
    transactions_count: number;
    items_sold: number;
    phone: string | null;
    class_id: number | null;
    avatar: string | null;
    access: PicketFeature[];
    week_schedule: (ScheduleDay & {
        status: 'today' | 'done' | 'missed' | 'planned' | 'off';
    })[];
    recent_activities: {
        id: number;
        time: string;
        label: string;
        source: string;
        amount: number;
    }[];
};

type Props = {
    upJurusan: UpJurusan | null;
    picketStats?: PicketStats | null;
    classes: { id: number; name: string }[];
    temporaryPassword: string | null;
};

function initialsOf(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
        return 'PO';
    }

    if (parts.length === 1) {
        return parts[0].slice(0, 2).toUpperCase();
    }

    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatCompactRupiah(value: number): string {
    if (value >= 1_000_000) {
        return `Rp ${(value / 1_000_000).toFixed(1).replace('.', ',')} jt`;
    }

    return formatRupiah(value);
}

function formatDate(value: string | null): string {
    if (!value) {
        return '-';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(new Date(value));
}

function formatActivityTime(value: string): string {
    const date = new Date(value);
    const today = new Date();

    if (date.toDateString() === today.toDateString()) {
        return `Hari ini ${new Intl.DateTimeFormat('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
        }).format(date)}`;
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
    }).format(date);
}

/** Always on, or never on, whatever the department admin picks. */
const FIXED_ACCESS = [
    {
        title: 'Proses pesanan online',
        description: 'Konfirmasi pembayaran & status pesanan UP',
        enabled: true,
    },
    {
        title: 'Kirim laporan harian',
        description: 'Tutup shift harian dan rekap transaksi',
        enabled: true,
    },
    {
        title: 'Hapus produk / ubah aturan UP',
        description: 'Khusus kewenangan Admin Jurusan',
        enabled: false,
    },
];

export default function CreatePicketOfficer({
    upJurusan,
    picketStats,
    classes,
    temporaryPassword,
}: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const picket = upJurusan?.picket_officers[0] ?? null;
    const [showPw, setShowPw] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    /* Assigned Picket Officer Dashboard (matches Dept Picket Officer in SmeCart.pen) */
    if (upJurusan && picket) {
        const stats: PicketStats = picketStats ?? {
            class_name: null,
            identity_number: null,
            active_since: null,
            reports_count: 0,
            sales_total: 0,
            transactions_count: 0,
            items_sold: 0,
            phone: null,
            class_id: null,
            avatar: null,
            access: PICKET_FEATURES.map((feature) => feature.key),
            week_schedule: [],
            recent_activities: [],
        };
        const officer: OfficerAccount = {
            id: picket.id,
            name: picket.name,
            email: picket.email,
            phone: stats.phone,
            class_id: stats.class_id,
            class_name: stats.class_name,
            identity_number: stats.identity_number,
            access: stats.access,
        };
        const access = [
            ...PICKET_FEATURES.map((feature) => ({
                title: feature.title,
                description: feature.description,
                enabled: stats.access.includes(feature.key),
            })),
            ...FIXED_ACCESS,
        ];

        return (
            <WorkspacePage className="md:space-y-[18px]">
                <Head title="Petugas Piket" />

                <WorkspaceHeader
                    title="Petugas piket"
                    description={`Satu akun operasional yang menjalankan ${upJurusan.name} — tugas, akses, dan performa`}
                    actions={
                        <>
                            <ResetPasswordDialog
                                name={officer.name}
                                email={officer.email}
                                meta={[officer.class_name, upJurusan.name]
                                    .filter(Boolean)
                                    .join(' · ')}
                                url={officerPassword(officer.id).url}
                                notice={`${officer.name} langsung dikeluarkan dari perangkat POS.`}
                                temporaryPassword={temporaryPassword}
                            >
                                <button
                                    type="button"
                                    className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    <KeyRound
                                        className="size-[15px]"
                                        aria-hidden="true"
                                    />
                                    Atur ulang kata sandi
                                </button>
                            </ResetPasswordDialog>
                            <EditAccountDrawer
                                officer={officer}
                                unitName={upJurusan.name}
                                classes={classes}
                            >
                                <button
                                    type="button"
                                    className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-[18px] text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    <UserPen
                                        className="size-[15px]"
                                        aria-hidden="true"
                                    />
                                    Ubah akun
                                </button>
                            </EditAccountDrawer>
                        </>
                    }
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
                    {/* Left Column: Account Card + Access Card */}
                    <div className="flex flex-col gap-4">
                        <section className="flex flex-col gap-4 rounded-[32px] bg-white p-6">
                            <div className="flex flex-col items-center gap-2 py-1.5 text-center">
                                {stats.avatar ? (
                                    <img
                                        src={stats.avatar}
                                        alt=""
                                        className="size-[72px] rounded-full object-cover"
                                    />
                                ) : (
                                    <span className="grid size-[72px] place-items-center rounded-full bg-brand text-2xl font-extrabold text-white">
                                        {initialsOf(picket.name)}
                                    </span>
                                )}
                                <h2 className="text-xl font-extrabold text-ink">
                                    {picket.name}
                                </h2>
                                <p className="text-[13px] font-bold text-brand">
                                    {picket.email}
                                </p>
                                <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-[11px] font-bold text-[#15803D]">
                                    Aktif bertugas
                                </span>
                            </div>

                            <div className="space-y-2.5 rounded-[24px] bg-[#F8FAFC] p-4 text-[13px]">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-subtle">
                                        Kelas
                                    </span>
                                    <span className="font-bold text-ink">
                                        {stats.class_name ?? '—'}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-subtle">
                                        NIS / NIP
                                    </span>
                                    <span className="font-bold text-ink tabular-nums">
                                        {stats.identity_number ?? '—'}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-subtle">
                                        Ditugaskan di
                                    </span>
                                    <span className="truncate font-bold text-ink">
                                        {upJurusan.name}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-subtle">
                                        Aktif sejak
                                    </span>
                                    <span className="font-bold text-ink">
                                        {formatDate(stats.active_since)}
                                    </span>
                                </div>
                            </div>
                            <SignOutEverywhereDialog officer={officer}>
                                <button
                                    type="button"
                                    className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-line bg-white px-4 text-[13px] font-bold text-[#B91C1C] transition-colors outline-none hover:bg-[#FEE2E2]/50 focus-visible:ring-2 focus-visible:ring-brand"
                                >
                                    <LogOut
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Keluarkan dari semua perangkat
                                </button>
                            </SignOutEverywhereDialog>
                        </section>

                        <section className="flex flex-1 flex-col gap-3 rounded-[32px] bg-white p-6">
                            <h3 className="text-base font-bold text-ink">
                                Hak akses
                            </h3>
                            <div className="space-y-3">
                                {access.map((perm) => (
                                    <div
                                        key={perm.title}
                                        className="flex items-center justify-between gap-3"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[13px] font-bold text-ink">
                                                {perm.title}
                                            </p>
                                            <p className="text-xs font-medium text-subtle">
                                                {perm.description}
                                            </p>
                                        </div>
                                        <span
                                            aria-label={
                                                perm.enabled
                                                    ? 'Aktif'
                                                    : 'Nonaktif'
                                            }
                                            className={cn(
                                                'inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5',
                                                perm.enabled
                                                    ? 'justify-end bg-brand'
                                                    : 'justify-start bg-[#CBD5E1]',
                                            )}
                                        >
                                            <span className="size-4 rounded-full bg-white" />
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </section>
                    </div>

                    {/* Right Column: Performance Row + Schedule + Recent Activity */}
                    <div className="flex min-w-0 flex-col gap-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <div className="flex flex-col gap-1 rounded-[28px] bg-brand px-5 py-4 text-white">
                                <span className="text-xs font-semibold text-[#C7D2FE]">
                                    Laporan bulan ini
                                </span>
                                <span className="text-[22px] font-extrabold tabular-nums">
                                    {stats.reports_count}
                                </span>
                                <span className="text-[11px] font-semibold text-[#C7D2FE]">
                                    tutup harian terkirim
                                </span>
                            </div>

                            <div className="flex flex-col gap-1 rounded-[28px] bg-white px-5 py-4">
                                <span className="text-xs font-semibold text-subtle">
                                    Transaksi POS
                                </span>
                                <span className="text-[22px] font-extrabold text-ink tabular-nums">
                                    {stats.transactions_count}
                                </span>
                                <span className="text-[11px] font-semibold text-[#15803D]">
                                    bulan ini
                                </span>
                            </div>

                            <div className="flex flex-col gap-1 rounded-[28px] bg-white px-5 py-4">
                                <span className="text-xs font-semibold text-subtle">
                                    Item terjual
                                </span>
                                <span className="text-[22px] font-extrabold text-ink tabular-nums">
                                    {stats.items_sold}
                                </span>
                                <span className="text-[11px] font-semibold text-subtle">
                                    unit via POS
                                </span>
                            </div>

                            <div className="flex flex-col gap-1 rounded-[28px] bg-white px-5 py-4">
                                <span className="text-xs font-semibold text-subtle">
                                    Penjualan ditangani
                                </span>
                                <span className="truncate text-[22px] font-extrabold text-ink tabular-nums">
                                    {formatCompactRupiah(stats.sales_total)}
                                </span>
                                <span className="text-[11px] font-semibold text-subtle">
                                    bulan ini
                                </span>
                            </div>
                        </div>

                        <section className="flex flex-col gap-3 rounded-[32px] bg-white p-6">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-base font-bold text-ink">
                                    Jadwal piket minggu ini
                                </h3>
                                <div className="flex items-center gap-4">
                                    {stats.week_schedule.length > 0 && (
                                        <EditScheduleDialog
                                            officer={officer}
                                            unitName={upJurusan.name}
                                            days={stats.week_schedule}
                                        >
                                            <button
                                                type="button"
                                                className="rounded-full text-xs font-bold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35"
                                            >
                                                Ubah jadwal
                                            </button>
                                        </EditScheduleDialog>
                                    )}
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                                {stats.week_schedule.map((item) => {
                                    const isToday = item.status === 'today';

                                    return (
                                        <div
                                            key={item.day}
                                            className={cn(
                                                'flex flex-col gap-1 rounded-[20px] p-3.5',
                                                isToday
                                                    ? 'bg-ink text-white'
                                                    : 'bg-[#F8FAFC] text-ink',
                                            )}
                                        >
                                            <span className="text-xs font-extrabold">
                                                {item.day} · {item.date_label}
                                            </span>
                                            <span
                                                className={cn(
                                                    'text-[11px] font-medium',
                                                    isToday
                                                        ? 'text-[#CBD5E1]'
                                                        : 'text-subtle',
                                                )}
                                            >
                                                {item.status === 'off'
                                                    ? 'Libur'
                                                    : item.starts_at
                                                      ? `${item.starts_at} – ${item.ends_at}`
                                                      : 'Jam belum diatur'}
                                            </span>
                                            <span
                                                className={cn(
                                                    'mt-1 text-[11px] font-bold',
                                                    isToday
                                                        ? 'text-[#86EFAC]'
                                                        : item.status === 'done'
                                                          ? 'text-[#15803D]'
                                                          : item.status ===
                                                              'missed'
                                                            ? 'text-[#B91C1C]'
                                                            : 'text-subtle',
                                                )}
                                            >
                                                {isToday
                                                    ? 'Bertugas'
                                                    : item.status === 'done'
                                                      ? 'Laporan terkirim'
                                                      : item.status === 'missed'
                                                        ? 'Belum lapor'
                                                        : item.status === 'off'
                                                          ? 'Tidak bertugas'
                                                          : 'Terjadwal'}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        <section className="flex flex-1 flex-col gap-2.5 rounded-[32px] bg-white p-6">
                            <div className="flex items-center justify-between gap-2 pb-1">
                                <h3 className="text-base font-bold text-ink">
                                    Aktivitas petugas terbaru
                                </h3>
                                <Link
                                    href="/admin-jurusan/activity-log"
                                    className="text-xs font-bold text-brand hover:underline"
                                >
                                    Buka log aktivitas
                                </Link>
                            </div>

                            {stats.recent_activities.length === 0 ? (
                                <div className="rounded-[24px] bg-[#F8FAFC] px-4 py-8 text-center">
                                    <p className="text-sm font-bold text-ink">
                                        Belum ada aktivitas tercatat
                                    </p>
                                    <p className="mt-1 text-xs text-subtle">
                                        Transaksi POS dan penerimaan barang oleh
                                        petugas piket akan tampil di sini.
                                    </p>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-2">
                                    {stats.recent_activities.map((activity) => (
                                        <div
                                            key={activity.id}
                                            className="flex flex-wrap items-center gap-3 rounded-[20px] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px] sm:flex-nowrap sm:rounded-full"
                                        >
                                            {activity.source === 'pos_sale' ? (
                                                <Receipt className="size-[15px] shrink-0 text-brand" />
                                            ) : (
                                                <Package className="size-[15px] shrink-0 text-brand" />
                                            )}
                                            <span className="w-[125px] shrink-0 font-bold text-ink">
                                                {formatActivityTime(
                                                    activity.time,
                                                )}
                                            </span>
                                            <span className="min-w-0 flex-1 truncate font-medium text-ink">
                                                {activity.label}
                                            </span>
                                            {activity.amount > 0 && (
                                                <span className="shrink-0 font-extrabold text-ink tabular-nums">
                                                    {formatRupiah(
                                                        activity.amount,
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>
                </div>
            </WorkspacePage>
        );
    }

    return (
        <WorkspacePage maxWidth="3xl">
            <Head title="Buat Petugas Piket" />

            <WorkspaceHeader
                backHref="/admin-jurusan/up-jurusan"
                backLabel="UP Jurusan"
                title="Buat Akun Petugas Piket"
                description="Akun piket yang dibuat di sini otomatis terhubung ke UP Jurusan Anda."
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            {!upJurusan ? (
                <section className="rounded-[32px] bg-[#FEF3C7] p-6">
                    <p className="text-base font-bold text-[#92400E]">
                        UP Jurusan belum tersedia
                    </p>
                    <p className="mt-1 text-sm text-[#92400E]/80">
                        Buat UP Jurusan terlebih dahulu sebelum membuat akun
                        petugas piket.
                    </p>
                    <Button asChild size="sm" className="mt-4 rounded-full">
                        <Link href="/admin-jurusan/up-jurusan">
                            Buat UP Jurusan
                        </Link>
                    </Button>
                </section>
            ) : (
                <WorkspaceSection
                    title={`Akun Petugas Piket · ${upJurusan.name}`}
                    description="Satu UP Jurusan dioperasikan oleh satu akun petugas piket. Password dapat diganti setelah login."
                >
                    <Form
                        action={`/admin-jurusan/up-jurusan/${upJurusan.id}/pickets`}
                        method="post"
                        className="space-y-5"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-5 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="name"
                                            className="text-ink"
                                        >
                                            Nama *
                                        </Label>
                                        <Input
                                            id="name"
                                            name="name"
                                            placeholder="Contoh: Rina Aulia"
                                            required
                                            aria-invalid={Boolean(errors.name)}
                                        />
                                        <InputError
                                            message={errors.name}
                                            className="text-xs"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="email"
                                            className="text-ink"
                                        >
                                            Email *
                                        </Label>
                                        <Input
                                            id="email"
                                            name="email"
                                            type="email"
                                            placeholder="picket@example.sch.id"
                                            required
                                            aria-invalid={Boolean(errors.email)}
                                        />
                                        <InputError
                                            message={errors.email}
                                            className="text-xs"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="password"
                                            className="text-ink"
                                        >
                                            Password *
                                        </Label>
                                        <div className="relative">
                                            <Input
                                                id="password"
                                                name="password"
                                                type={
                                                    showPw ? 'text' : 'password'
                                                }
                                                placeholder="Minimal 8 karakter"
                                                required
                                                className="pr-11"
                                                aria-invalid={Boolean(
                                                    errors.password,
                                                )}
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowPw(!showPw)
                                                }
                                                className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-[12px] text-subtle hover:bg-white hover:text-ink"
                                                aria-label={
                                                    showPw
                                                        ? 'Sembunyikan password'
                                                        : 'Tampilkan password'
                                                }
                                            >
                                                {showPw ? (
                                                    <EyeOff className="size-4" />
                                                ) : (
                                                    <Eye className="size-4" />
                                                )}
                                            </button>
                                        </div>
                                        <InputError
                                            message={errors.password}
                                            className="text-xs"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="password_confirmation"
                                            className="text-ink"
                                        >
                                            Konfirmasi Password *
                                        </Label>
                                        <div className="relative">
                                            <Input
                                                id="password_confirmation"
                                                name="password_confirmation"
                                                type={
                                                    showConfirm
                                                        ? 'text'
                                                        : 'password'
                                                }
                                                placeholder="Ulangi password"
                                                required
                                                className="pr-11"
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowConfirm(!showConfirm)
                                                }
                                                className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-[12px] text-subtle hover:bg-white hover:text-ink"
                                                aria-label={
                                                    showConfirm
                                                        ? 'Sembunyikan konfirmasi password'
                                                        : 'Tampilkan konfirmasi password'
                                                }
                                            >
                                                {showConfirm ? (
                                                    <EyeOff className="size-4" />
                                                ) : (
                                                    <Eye className="size-4" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col-reverse gap-3 border-t border-line/60 pt-5 sm:flex-row sm:justify-end">
                                    <Button
                                        asChild
                                        type="button"
                                        variant="outline"
                                        className="rounded-full"
                                    >
                                        <Link href="/admin-jurusan/up-jurusan">
                                            Batal
                                        </Link>
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        className="rounded-full"
                                    >
                                        {processing
                                            ? 'Membuat...'
                                            : 'Buat & Hubungkan'}
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                </WorkspaceSection>
            )}
        </WorkspacePage>
    );
}

CreatePicketOfficer.layout = {
    breadcrumbs: [
        { title: 'UP Jurusan', href: '/admin-jurusan/up-jurusan' },
        {
            title: 'Petugas Piket',
            href: '/admin-jurusan/picket-officer/create',
        },
    ],
};
