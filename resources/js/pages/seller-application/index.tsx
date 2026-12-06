import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    ChevronRight,
    Clock3,
    FileText,
    Info,
    LayoutDashboard,
    MessageSquare,
    Phone,
    ShieldCheck,
    Store,
    UserRound,
    XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { WorkspaceFlashBanner } from '@/components/workspace';

type SellerApplication = {
    id: number;
    store_name: string;
    phone: string;
    product_plan: string;
    reason: string | null;
    status: 'pending' | 'approved' | 'rejected';
    rejection_reason: string | null;
    created_at: string | null;
    reviewed_at: string | null;
};

type Props = {
    application: SellerApplication | null;
};

const statusMeta = {
    pending: {
        label: 'Menunggu Verifikasi',
        icon: Clock3,
        badgeVariant: 'warning' as const,
        cardBorder: 'border-[#FDE68A]',
        iconBg: 'bg-[#FEF3C7] text-[#92400E]',
    },
    approved: {
        label: 'Disetujui',
        icon: CheckCircle2,
        badgeVariant: 'success' as const,
        cardBorder: 'border-[#BBF7D0]',
        iconBg: 'bg-[#DCFCE7] text-[#166534]',
    },
    rejected: {
        label: 'Ditolak',
        icon: XCircle,
        badgeVariant: 'destructive' as const,
        cardBorder: 'border-[#FECACA]',
        iconBg: 'bg-[#FEE2E2] text-[#991B1B]',
    },
};

function StepIndicator({
    application,
}: {
    application: SellerApplication | null;
}) {
    const activeStep = useMemo(() => {
        if (!application || application.status === 'rejected') {
            return 1;
        }

        if (application.status === 'pending') {
            return 2;
        }

        return 3;
    }, [application]);

    const steps = [
        { n: 1, title: 'Isi Data', desc: 'Lengkapi profil toko' },
        { n: 2, title: 'Verifikasi Admin', desc: '1 sampai 2 hari kerja' },
        { n: 3, title: 'Mulai Jualan', desc: 'Kelola produk dan stok' },
    ];

    return (
        <div className="rounded-2xl border border-[#E6E2D8] bg-white p-4 sm:p-5">
            <p className="text-xs font-bold tracking-wider text-[#57534E] uppercase">
                Alur Pengajuan
            </p>
            <ol className="mt-4 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
                {steps.map((s) => {
                    const isActive = s.n === activeStep;
                    const isDone =
                        s.n < activeStep ||
                        (application?.status === 'approved' && s.n <= 3);

                    return (
                        <li
                            key={s.n}
                            className="flex items-start gap-3 rounded-xl border border-[#F3F1EC] bg-[#FAF9F6] p-3"
                        >
                            <span
                                className={[
                                    'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                                    isDone
                                        ? 'bg-[#0059B8] text-white'
                                        : isActive
                                          ? 'bg-[#EDF4FC] text-[#004999] ring-1 ring-[#C7DEF9]'
                                          : 'bg-white text-[#57534E] ring-1 ring-[#E6E2D8]',
                                ].join(' ')}
                                aria-current={isActive ? 'step' : undefined}
                            >
                                {isDone ? (
                                    <CheckCircle2
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    s.n
                                )}
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#111827]">
                                    {s.title}
                                </p>
                                <p className="mt-0.5 text-xs text-[#57534E]">
                                    {s.desc}
                                </p>
                            </div>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}

function formatDate(iso: string | null) {
    if (!iso) {
        return '-';
    }

    try {
        return new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(new Date(iso));
    } catch {
        return iso;
    }
}

export default function SellerApplicationIndex({ application }: Props) {
    const { flash } = usePage().props as unknown as {
        flash?: { success?: string; error?: string };
    };
    const canApply = !application || application.status === 'rejected';
    const meta = application ? statusMeta[application.status] : null;
    const StatusIcon = meta?.icon;

    const prefill = application?.status === 'rejected' ? application : null;
    const [storeName, setStoreName] = useState(prefill?.store_name ?? '');
    const [phone, setPhone] = useState(prefill?.phone ?? '');
    const [productPlan, setProductPlan] = useState(prefill?.product_plan ?? '');
    const [reason, setReason] = useState(prefill?.reason ?? '');

    const isApproved = application?.status === 'approved';

    return (
        <>
            <Head title="Daftar Jadi Penjual" />

            <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
                <nav
                    aria-label="Breadcrumb"
                    className="flex flex-wrap items-center gap-1 text-sm text-[#57534E]"
                >
                    <Link
                        href="/"
                        className="inline-flex min-h-11 items-center rounded-md px-1.5 font-medium hover:text-[#0059B8] focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none sm:min-h-9"
                    >
                        Beranda
                    </Link>
                    <ChevronRight className="size-4" aria-hidden="true" />
                    <Link
                        href="/settings/profile"
                        className="inline-flex min-h-11 items-center rounded-md px-1.5 font-medium hover:text-[#0059B8] focus-visible:ring-2 focus-visible:ring-[#0059B8] focus-visible:outline-none sm:min-h-9"
                    >
                        Akun Saya
                    </Link>
                    <ChevronRight className="size-4" aria-hidden="true" />
                    <span
                        className="px-1.5 font-semibold text-[#111827]"
                        aria-current="page"
                    >
                        Daftar Jadi Penjual
                    </span>
                </nav>

                <header className="flex flex-col gap-4 border-b border-[#E6E2D8] pb-5 lg:flex-row lg:items-end lg:justify-between">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h1 className="font-heading text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                                Daftar Jadi Penjual EduCart
                            </h1>
                            {application && meta && (
                                <Badge variant={meta.badgeVariant}>
                                    {StatusIcon && (
                                        <StatusIcon
                                            className="size-3.5"
                                            aria-hidden="true"
                                        />
                                    )}
                                    {meta.label}
                                </Badge>
                            )}
                        </div>
                        <p className="max-w-2xl text-sm leading-relaxed text-[#4B5563]">
                            Akun belanjamu tetap bisa dipakai seperti biasa.
                            Setelah disetujui admin, kamu bisa mengelola katalog
                            dan menerima pesanan dari warga sekolah.
                        </p>
                    </div>

                    <div className="shrink-0">
                        {isApproved ? (
                            <Button asChild>
                                <Link href="/seller/dashboard">
                                    <LayoutDashboard
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Buka Dashboard Penjual
                                </Link>
                            </Button>
                        ) : (
                            <Button
                                asChild
                                variant="outline"
                                className="border-[#E6E2D8]"
                            >
                                <Link href="/settings/profile">
                                    <ArrowLeft
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Kembali ke Akun
                                </Link>
                            </Button>
                        )}
                    </div>
                </header>

                <WorkspaceFlashBanner
                    success={flash?.success}
                    error={flash?.error}
                />

                <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
                    {/* Info & Status Column */}
                    <div className="space-y-5">
                        <StepIndicator application={application} />

                        <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5">
                            <h2 className="font-heading text-base font-bold text-[#111827]">
                                Informasi Penjualan di EduCart
                            </h2>
                            <ul className="mt-4 space-y-3.5 text-sm leading-6 text-[#4B5563]">
                                <li className="flex gap-3">
                                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#EDF4FC] text-[#004999]">
                                        <Store
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <span>
                                        <strong className="font-semibold text-[#111827]">
                                            Kelola produk mandiri:
                                        </strong>{' '}
                                        unggah produk ready stock, pre-order,
                                        atau titip jual lewat UP Jurusan.
                                    </span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#EDF4FC] text-[#004999]">
                                        <ShieldCheck
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <span>
                                        <strong className="font-semibold text-[#111827]">
                                            Pembayaran terverifikasi:
                                        </strong>{' '}
                                        transaksi tunai dicatat jelas oleh
                                        penjual atau petugas piket.
                                    </span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-[#EDF4FC] text-[#004999]">
                                        <UserRound
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <span>
                                        <strong className="font-semibold text-[#111827]">
                                            Komunitas sekolah:
                                        </strong>{' '}
                                        produkmu dapat dibeli siswa, guru, dan
                                        staf sekolah.
                                    </span>
                                </li>
                            </ul>

                            <div className="mt-4 rounded-xl border border-[#C7DEF9] bg-[#EDF4FC] p-3.5">
                                <p className="flex items-center gap-2 text-xs font-bold text-[#004999]">
                                    <Info
                                        className="size-4 shrink-0"
                                        aria-hidden="true"
                                    />
                                    Tips agar cepat disetujui
                                </p>
                                <p className="mt-1 text-xs leading-5 text-[#4B5563]">
                                    Tuliskan rencana produk secara spesifik
                                    (misalnya: makanan ringan kemasan, alat
                                    tulis, atau sablon kaos kelas) dan pastikan
                                    nomor WhatsApp aktif.
                                </p>
                            </div>
                        </section>

                        {application && meta && StatusIcon && (
                            <section
                                className={`rounded-2xl border bg-white p-5 ${meta.cardBorder}`}
                            >
                                <div className="flex items-center gap-3">
                                    <span
                                        className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}
                                    >
                                        <StatusIcon
                                            className="size-4.5"
                                            aria-hidden="true"
                                        />
                                    </span>
                                    <div>
                                        <h2 className="font-heading text-base font-bold text-[#111827]">
                                            Status Pengajuan Terakhir
                                        </h2>
                                        <p className="text-xs text-[#57534E]">
                                            {application.store_name} · ID #
                                            {application.id}
                                        </p>
                                    </div>
                                </div>

                                <div className="mt-4 space-y-2 rounded-xl border border-[#E6E2D8] bg-[#FAF9F6] p-3.5 text-xs">
                                    <div className="flex justify-between gap-4">
                                        <span className="text-[#57534E]">
                                            Tanggal diajukan
                                        </span>
                                        <span className="font-semibold text-[#111827]">
                                            {formatDate(application.created_at)}
                                        </span>
                                    </div>
                                    <Separator />
                                    <div className="flex justify-between gap-4">
                                        <span className="text-[#57534E]">
                                            Tanggal direview
                                        </span>
                                        <span className="font-semibold text-[#111827]">
                                            {application.reviewed_at
                                                ? formatDate(
                                                      application.reviewed_at,
                                                  )
                                                : 'Belum direview'}
                                        </span>
                                    </div>
                                </div>

                                {application.status === 'rejected' &&
                                    application.rejection_reason && (
                                        <div className="mt-3 rounded-xl border border-[#FECACA] bg-[#FEE2E2]/60 p-3.5">
                                            <p className="flex items-center gap-1.5 text-xs font-bold text-[#991B1B]">
                                                <MessageSquare
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                Alasan Penolakan
                                            </p>
                                            <p className="mt-1 text-sm text-[#991B1B]">
                                                {application.rejection_reason}
                                            </p>
                                        </div>
                                    )}
                            </section>
                        )}
                    </div>

                    {/* Application Form / Status Column */}
                    <section className="rounded-2xl border border-[#E6E2D8] bg-white p-5 sm:p-6">
                        <div className="flex items-center gap-3 border-b border-[#F3F1EC] pb-4">
                            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#0F172A] text-white">
                                <FileText
                                    className="size-4.5"
                                    aria-hidden="true"
                                />
                            </span>
                            <div>
                                <h2 className="font-heading text-base font-bold text-[#111827]">
                                    Formulir Pengajuan Penjual
                                </h2>
                                <p className="text-sm text-[#57534E]">
                                    {canApply
                                        ? 'Lengkapi data toko dan rencana produkmu di bawah ini.'
                                        : isApproved
                                          ? 'Pengajuanmu sudah disetujui.'
                                          : 'Pengajuanmu sedang ditinjau admin.'}
                                </p>
                            </div>
                        </div>

                        <div className="pt-5">
                            {canApply ? (
                                <Form
                                    action="/seller-application"
                                    method="post"
                                    className="space-y-5"
                                    disableWhileProcessing
                                >
                                    {({ errors, processing }) => (
                                        <>
                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor="store_name"
                                                    className="text-sm font-semibold text-[#111827]"
                                                >
                                                    Nama toko{' '}
                                                    <span className="text-[#991B1B]">
                                                        *
                                                    </span>
                                                </Label>
                                                <div className="relative">
                                                    <Store
                                                        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#57534E]"
                                                        aria-hidden="true"
                                                    />
                                                    <Input
                                                        id="store_name"
                                                        name="store_name"
                                                        required
                                                        maxLength={100}
                                                        placeholder="Contoh: Toko ATK XI RPL"
                                                        className="border-[#E6E2D8] pl-10"
                                                        autoComplete="organization"
                                                        aria-invalid={Boolean(
                                                            errors.store_name,
                                                        )}
                                                        aria-describedby={
                                                            errors.store_name
                                                                ? 'store_name-error'
                                                                : undefined
                                                        }
                                                        value={storeName}
                                                        onChange={(e) =>
                                                            setStoreName(
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <div className="flex items-center justify-between gap-2">
                                                    <InputError
                                                        id="store_name-error"
                                                        message={
                                                            errors.store_name
                                                        }
                                                    />
                                                    <span
                                                        className="ml-auto text-xs text-[#57534E] tabular-nums"
                                                        aria-live="polite"
                                                    >
                                                        {storeName.length}/100
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor="phone"
                                                    className="text-sm font-semibold text-[#111827]"
                                                >
                                                    Nomor WhatsApp{' '}
                                                    <span className="text-[#991B1B]">
                                                        *
                                                    </span>
                                                </Label>
                                                <div className="relative">
                                                    <Phone
                                                        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#57534E]"
                                                        aria-hidden="true"
                                                    />
                                                    <Input
                                                        id="phone"
                                                        name="phone"
                                                        required
                                                        maxLength={30}
                                                        placeholder="08xxxxxxxxxx"
                                                        className="border-[#E6E2D8] pl-10"
                                                        inputMode="tel"
                                                        autoComplete="tel"
                                                        aria-invalid={Boolean(
                                                            errors.phone,
                                                        )}
                                                        value={phone}
                                                        onChange={(e) =>
                                                            setPhone(
                                                                e.target.value,
                                                            )
                                                        }
                                                    />
                                                </div>
                                                <InputError
                                                    message={errors.phone}
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor="product_plan"
                                                    className="text-sm font-semibold text-[#111827]"
                                                >
                                                    Produk yang akan dijual{' '}
                                                    <span className="text-[#991B1B]">
                                                        *
                                                    </span>
                                                </Label>
                                                <Textarea
                                                    id="product_plan"
                                                    name="product_plan"
                                                    required
                                                    maxLength={1000}
                                                    placeholder="Tulis jenis produk, misalnya makanan ringan, alat tulis, atau karya jurusan."
                                                    className="min-h-28 border-[#E6E2D8]"
                                                    aria-invalid={Boolean(
                                                        errors.product_plan,
                                                    )}
                                                    value={productPlan}
                                                    onChange={(e) =>
                                                        setProductPlan(
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                                <div className="flex items-center justify-between gap-2">
                                                    <InputError
                                                        message={
                                                            errors.product_plan
                                                        }
                                                    />
                                                    <span className="ml-auto text-xs text-[#57534E] tabular-nums">
                                                        {productPlan.length}
                                                        /1000
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="grid gap-2">
                                                <Label
                                                    htmlFor="reason"
                                                    className="text-sm font-semibold text-[#111827]"
                                                >
                                                    Catatan tambahan{' '}
                                                    <span className="text-xs font-normal text-[#57534E]">
                                                        (opsional)
                                                    </span>
                                                </Label>
                                                <Textarea
                                                    id="reason"
                                                    name="reason"
                                                    maxLength={1000}
                                                    placeholder="Ceritakan pengalaman jualan atau jadwal layanan tokomu."
                                                    className="min-h-24 border-[#E6E2D8]"
                                                    aria-invalid={Boolean(
                                                        errors.reason,
                                                    )}
                                                    value={reason}
                                                    onChange={(e) =>
                                                        setReason(
                                                            e.target.value,
                                                        )
                                                    }
                                                />
                                                <div className="flex items-center justify-between gap-2">
                                                    <InputError
                                                        message={errors.reason}
                                                    />
                                                    <span className="ml-auto text-xs text-[#57534E] tabular-nums">
                                                        {reason.length}/1000
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex flex-col gap-3 border-t border-[#F3F1EC] pt-5 sm:flex-row sm:items-center sm:justify-between">
                                                <p className="text-xs leading-5 text-[#57534E]">
                                                    Pastikan data toko sudah
                                                    benar sebelum dikirim.
                                                </p>
                                                <Button
                                                    type="submit"
                                                    disabled={processing}
                                                    className="w-full sm:w-auto"
                                                >
                                                    {processing && <Spinner />}
                                                    {processing
                                                        ? 'Mengirim...'
                                                        : 'Kirim Pengajuan'}
                                                </Button>
                                            </div>
                                        </>
                                    )}
                                </Form>
                            ) : isApproved ? (
                                <div className="space-y-4 py-4 text-center">
                                    <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#166534]">
                                        <CheckCircle2
                                            className="size-7"
                                            aria-hidden="true"
                                        />
                                    </div>
                                    <div>
                                        <h3 className="font-heading text-lg font-bold text-[#111827]">
                                            Akun Penjual Sudah Aktif
                                        </h3>
                                        <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-[#4B5563]">
                                            Kamu sudah bisa menambahkan produk,
                                            mengatur stok, dan memproses
                                            pesanan dari dashboard penjual.
                                        </p>
                                    </div>
                                    <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                                        <Button asChild>
                                            <Link href="/seller/dashboard">
                                                <LayoutDashboard
                                                    className="size-4"
                                                    aria-hidden="true"
                                                />
                                                Buka Dashboard Penjual
                                            </Link>
                                        </Button>
                                        <Button
                                            asChild
                                            variant="outline"
                                            className="border-[#E6E2D8]"
                                        >
                                            <Link href="/">
                                                Kembali ke Katalog
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="flex gap-3 rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/60 p-4">
                                        <Clock3
                                            className="mt-0.5 size-5 shrink-0 text-[#92400E]"
                                            aria-hidden="true"
                                        />
                                        <div className="text-sm text-[#92400E]">
                                            <p className="font-semibold">
                                                Pengajuan sedang diverifikasi
                                            </p>
                                            <p className="mt-1 leading-6">
                                                Admin akan meninjau data tokomu
                                                dalam 1 sampai 2 hari kerja.
                                                Kamu akan menerima notifikasi
                                                saat hasilnya keluar.
                                            </p>
                                        </div>
                                    </div>
                                    <dl className="space-y-2.5 rounded-xl border border-[#E6E2D8] bg-[#FAF9F6] p-4 text-sm">
                                        <div className="flex justify-between gap-4">
                                            <dt className="text-[#57534E]">
                                                Nama toko
                                            </dt>
                                            <dd className="font-semibold text-[#111827]">
                                                {application?.store_name}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between gap-4">
                                            <dt className="text-[#57534E]">
                                                WhatsApp
                                            </dt>
                                            <dd className="font-semibold text-[#111827]">
                                                {application?.phone}
                                            </dd>
                                        </div>
                                        <div className="flex justify-between gap-4">
                                            <dt className="text-[#57534E]">
                                                Diajukan pada
                                            </dt>
                                            <dd className="text-[#4B5563]">
                                                {formatDate(
                                                    application?.created_at ??
                                                        null,
                                                )}
                                            </dd>
                                        </div>
                                    </dl>
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="w-full border-[#E6E2D8]"
                                    >
                                        <Link href="/settings/profile">
                                            <ArrowLeft
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                            Kembali ke Akun
                                        </Link>
                                    </Button>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </div>
        </>
    );
}
