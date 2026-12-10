import { Form, Head, Link, usePage } from '@inertiajs/react';
import { FileSpreadsheet, Pencil, Store } from 'lucide-react';
import { useState } from 'react';
import { ChangeOfficerDialog } from '@/components/admin-jurusan/change-officer-dialog';
import { EditUnitDrawer } from '@/components/admin-jurusan/edit-unit-drawer';
import {
    OPENING_DAYS,
    OpeningHoursDialog,
} from '@/components/admin-jurusan/opening-hours-dialog';
import type { OpeningHours } from '@/components/admin-jurusan/opening-hours-dialog';
import InputError from '@/components/input-error';
import { pauseStatus } from '@/components/pause-sales-dialog';
import { PauseUnitButton } from '@/components/pause-unit-button';
import type { SalesPause } from '@/components/pause-unit-button';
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
import {
    pause as pauseSales,
    resume as resumeSales,
} from '@/routes/admin-jurusan/unit';

type UpJurusanItem = {
    id: number;
    name: string;
    description: string | null;
    category: string | null;
    location: string | null;
    photo: string | null;
    allows_pre_orders: boolean;
    accepts_consignment: boolean;
    opening_hours: OpeningHours | null;
    pre_order_cutoff: string | null;
    is_open: boolean;
    sales_pause: SalesPause | null;
    open_orders: number;
    picket_officers: {
        id: number;
        name: string;
        email: string;
        up_jurusan_id: number | null;
    }[];
    products: {
        id: number;
        name: string;
        category_name: string;
        price: number;
        stock: number;
        sold_this_month?: number;
        status: { code: string; label: string };
    }[];
    consigned_products?: {
        id: number;
        name: string;
        seller_name: string;
        price: number;
        stock: number;
        sold: number;
        status: { code: string; label: string };
    }[];
    month_stats?: {
        revenue: number;
        transactions: number;
        avg_basket: number;
        total_products: number;
    };
    revenue_chart: { day: string; revenue: number }[];
    summary: {
        revenue_7_days: number;
        up_product_count: number;
        active_consignment_count: number;
        available_stock: number;
        picket_names: string[];
    };
};

type Props = {
    upJurusans: UpJurusanItem[];
    picketOptions: {
        id: number;
        name: string;
        email: string;
        up_jurusan_id: number | null;
    }[];
    categories: { id: number; name: string }[];
};

function formatCompactRupiah(value: number): string {
    if (value >= 1_000_000) {
        return `Rp ${(value / 1_000_000).toFixed(1).replace('.', ',')} jt`;
    }

    return formatRupiah(value);
}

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

export default function AdminJurusanUpJurusan({
    upJurusans,
    picketOptions,
}: Props) {
    const [officerOpen, setOfficerOpen] = useState(false);
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const up = upJurusans[0] ?? null;

    if (!up) {
        return (
            <WorkspacePage>
                <Head title="UP Jurusan" />

                <WorkspaceHeader
                    title="UP Jurusan"
                    description="Buat unit produksi jurusan yang akan menjadi outlet POS dan etalase SmeCart."
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                <WorkspaceSection
                    title="Buat UP Jurusan Pertama"
                    description="Nama UP akan menjadi brand di katalog dan POS. Contoh: Kantin AKL, UP RPL, atau UP Tata Busana."
                >
                    <Form
                        action="/admin-jurusan/up-jurusan"
                        method="post"
                        disableWhileProcessing
                        className="grid gap-4 md:grid-cols-[1fr_1.5fr_auto]"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="up_name"
                                        className="text-xs font-medium text-ink"
                                    >
                                        Nama UP *
                                    </Label>
                                    <Input
                                        id="up_name"
                                        name="name"
                                        placeholder="Contoh: Kantin AKL"
                                        required
                                        aria-invalid={Boolean(errors.name)}
                                    />
                                    <InputError message={errors.name} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="up_description"
                                        className="text-xs font-medium text-ink"
                                    >
                                        Deskripsi singkat
                                    </Label>
                                    <Input
                                        id="up_description"
                                        name="description"
                                        placeholder="Contoh: Makanan & minuman · Ruang 104, Gedung B"
                                        aria-invalid={Boolean(
                                            errors.description,
                                        )}
                                    />
                                    <InputError message={errors.description} />
                                </div>
                                <div className="flex items-end">
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        className="w-full rounded-full md:w-auto"
                                    >
                                        {processing ? 'Membuat...' : 'Buat UP'}
                                    </Button>
                                </div>
                            </>
                        )}
                    </Form>
                </WorkspaceSection>
            </WorkspacePage>
        );
    }

    const picket = up.picket_officers[0] ?? null;
    const monthStats = up.month_stats ?? {
        revenue: up.summary.revenue_7_days,
        transactions: 0,
        avg_basket: 0,
        total_products: up.products.length,
    };
    const consigned = up.consigned_products ?? [];

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <Head title={`UP Jurusan · ${up.name}`} />

            <WorkspaceHeader
                title="UP Jurusan"
                description="Unit produksi jurusan yang dijalankan oleh satu akun petugas piket"
                actions={
                    <>
                        <Link
                            href={`/admin-jurusan/up-jurusan/${up.id}/products/import`}
                            className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-canvas"
                        >
                            <FileSpreadsheet
                                className="size-[15px]"
                                aria-hidden="true"
                            />
                            Import katalog
                        </Link>
                        <PauseUnitButton
                            pause={up.sales_pause}
                            openOrders={up.open_orders}
                            pauseUrl={pauseSales().url}
                            resumeUrl={resumeSales().url}
                        />
                        <EditUnitDrawer unit={up}>
                            <button
                                type="button"
                                className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-[18px] text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                <Pencil
                                    className="size-[15px]"
                                    aria-hidden="true"
                                />
                                Ubah unit
                            </button>
                        </EditUnitDrawer>
                    </>
                }
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            {/* Unit Hero (matches Dept Point of Sale in SmeCart.pen) */}
            <section className="flex flex-col gap-5 rounded-[32px] bg-white p-6 xl:flex-row xl:items-center xl:gap-6">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                    {up.photo ? (
                        <img
                            src={up.photo}
                            alt=""
                            className="size-[72px] shrink-0 rounded-full object-cover"
                        />
                    ) : (
                        <span className="grid size-[72px] shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                            <Store className="size-7" aria-hidden="true" />
                        </span>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                            <h2 className="truncate text-2xl font-extrabold text-ink">
                                {up.name}
                            </h2>
                            <span
                                title={
                                    up.sales_pause
                                        ? pauseStatus(up.sales_pause)
                                        : undefined
                                }
                                className={cn(
                                    'rounded-full px-2.5 py-1 text-[11px] font-bold',
                                    up.sales_pause
                                        ? 'bg-[#FEF3C7] text-[#92400E]'
                                        : up.is_open
                                          ? 'bg-[#DCFCE7] text-[#15803D]'
                                          : 'bg-canvas text-subtle',
                                )}
                            >
                                {up.sales_pause
                                    ? 'Dijeda'
                                    : up.is_open
                                      ? 'Buka sekarang'
                                      : 'Sedang tutup'}
                            </span>
                        </div>
                        <p className="truncate text-[13px] font-medium text-subtle">
                            {[up.category, up.location]
                                .filter(Boolean)
                                .join(' · ') ||
                                up.description ||
                                'Unit produksi sekolah'}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:shrink-0 xl:gap-6">
                    <div className="min-w-[100px]">
                        <p className="text-[11px] font-semibold text-subtle">
                            Omzet bulan ini
                        </p>
                        <p className="text-xl font-extrabold text-ink tabular-nums">
                            {formatCompactRupiah(monthStats.revenue)}
                        </p>
                    </div>
                    <div className="min-w-[90px]">
                        <p className="text-[11px] font-semibold text-subtle">
                            Transaksi
                        </p>
                        <p className="text-xl font-extrabold text-ink tabular-nums">
                            {monthStats.transactions}
                        </p>
                    </div>
                    <div className="min-w-[100px]">
                        <p className="text-[11px] font-semibold text-subtle">
                            Rata-rata
                        </p>
                        <p className="text-xl font-extrabold text-ink tabular-nums">
                            {formatRupiah(monthStats.avg_basket)}
                        </p>
                    </div>
                    <div className="min-w-[80px]">
                        <p className="text-[11px] font-semibold text-subtle">
                            Produk
                        </p>
                        <p className="text-xl font-extrabold text-ink tabular-nums">
                            {monthStats.total_products}
                        </p>
                    </div>
                </div>
            </section>

            {/* Body: Catalog Card + Side Info Cards */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
                <section className="flex min-w-0 flex-col gap-2 rounded-[32px] bg-white p-6">
                    <div className="flex items-center justify-between gap-2 pb-1">
                        <h3 className="text-base font-bold text-ink">Produk</h3>
                        <Link
                            href={`/admin-jurusan/up-jurusan/${up.id}`}
                            className="text-xs font-bold text-brand hover:underline"
                        >
                            Kelola katalog
                        </Link>
                    </div>

                    {up.products.length === 0 && consigned.length === 0 ? (
                        <div className="rounded-[24px] bg-[#F8FAFC] px-4 py-10 text-center">
                            <p className="text-sm font-bold text-ink">
                                Belum ada produk di unit ini
                            </p>
                            <p className="mt-1 text-xs text-subtle">
                                Buka halaman kelola unit untuk menambahkan
                                produk UP atau import dari Excel.
                            </p>
                            <Link
                                href={`/admin-jurusan/up-jurusan/${up.id}`}
                                className="mt-4 inline-flex h-10 items-center justify-center rounded-full bg-ink px-5 text-xs font-bold text-white"
                            >
                                Tambah produk
                            </Link>
                        </div>
                    ) : (
                        <>
                            <div className="hidden grid-cols-[minmax(0,1fr)_96px_70px_84px_104px] gap-3 px-3.5 py-1 text-[11px] font-bold text-subtle sm:grid">
                                <span>Produk</span>
                                <span>Harga</span>
                                <span>Stok</span>
                                <span>Terjual</span>
                                <span>Status</span>
                            </div>

                            <div className="flex flex-col gap-2">
                                {up.products.map((product) => {
                                    const isLow = product.stock <= 12;

                                    return (
                                        <div
                                            key={`up-${product.id}`}
                                            className="grid grid-cols-1 items-center gap-2 rounded-[20px] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px] sm:grid-cols-[minmax(0,1fr)_96px_70px_84px_104px] sm:gap-3 sm:rounded-full"
                                        >
                                            <span className="truncate font-bold text-ink">
                                                {product.name}
                                            </span>
                                            <span className="font-medium text-ink tabular-nums">
                                                {formatRupiah(product.price)}
                                            </span>
                                            <span
                                                className={cn(
                                                    'font-bold tabular-nums',
                                                    isLow
                                                        ? 'text-[#B91C1C]'
                                                        : 'text-ink',
                                                )}
                                            >
                                                {product.stock}
                                            </span>
                                            <span className="font-medium text-subtle tabular-nums">
                                                {product.sold_this_month ?? 0}
                                            </span>
                                            <span>
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold',
                                                        isLow
                                                            ? 'bg-[#FEE2E2] text-[#B91C1C]'
                                                            : 'bg-[#DCFCE7] text-[#15803D]',
                                                    )}
                                                >
                                                    {isLow
                                                        ? 'Stok tipis'
                                                        : 'Aktif'}
                                                </span>
                                            </span>
                                        </div>
                                    );
                                })}

                                {consigned.map((item) => (
                                    <div
                                        key={`cs-${item.id}`}
                                        className="grid grid-cols-1 items-center gap-2 rounded-[20px] bg-[#F8FAFC] px-3.5 py-2.5 text-[13px] sm:grid-cols-[minmax(0,1fr)_96px_70px_84px_104px] sm:gap-3 sm:rounded-full"
                                    >
                                        <span className="truncate font-bold text-ink">
                                            {item.name} ·{' '}
                                            <span className="font-medium text-subtle">
                                                {item.seller_name}
                                            </span>
                                        </span>
                                        <span className="font-medium text-ink tabular-nums">
                                            {formatRupiah(item.price)}
                                        </span>
                                        <span className="font-bold text-ink tabular-nums">
                                            {item.stock > 0 ? item.stock : '—'}
                                        </span>
                                        <span className="font-medium text-subtle tabular-nums">
                                            {item.sold > 0 ? item.sold : '—'}
                                        </span>
                                        <span>
                                            <span className="inline-flex rounded-full bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold text-[#92400E]">
                                                Titipan
                                            </span>
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </section>

                <div className="flex flex-col gap-4">
                    <section className="flex flex-col gap-2.5 rounded-[32px] bg-white p-6">
                        <div className="flex items-center justify-between gap-2 pb-0.5">
                            <h3 className="text-base font-bold text-ink">
                                Jam operasional
                            </h3>
                            <OpeningHoursDialog
                                unitName={up.name}
                                hours={up.opening_hours}
                                cutoff={up.pre_order_cutoff}
                            >
                                <button
                                    type="button"
                                    className="rounded-full text-xs font-bold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35"
                                >
                                    Ubah
                                </button>
                            </OpeningHoursDialog>
                        </div>
                        {up.opening_hours ? (
                            OPENING_DAYS.map(({ key, label }) => {
                                const slot = up.opening_hours?.[key];

                                return (
                                    <div
                                        key={key}
                                        className="flex items-center justify-between text-[13px]"
                                    >
                                        <span className="font-medium text-subtle">
                                            {label}
                                        </span>
                                        <span className="font-bold text-ink tabular-nums">
                                            {slot
                                                ? `${slot.open} – ${slot.close}`
                                                : 'Tutup'}
                                        </span>
                                    </div>
                                );
                            })
                        ) : (
                            <p className="text-[13px] font-medium text-subtle">
                                Belum diatur, jadi pembeli bisa memesan kapan
                                saja.
                            </p>
                        )}
                        {up.pre_order_cutoff && (
                            <p className="text-xs font-medium text-subtle">
                                Pre-order ditutup pukul{' '}
                                {up.pre_order_cutoff.replace(':', '.')}
                            </p>
                        )}
                    </section>

                    <section className="flex flex-col gap-2.5 rounded-[32px] bg-white p-6">
                        <h3 className="pb-0.5 text-base font-bold text-ink">
                            Ringkasan stok & kas
                        </h3>
                        <div className="flex items-center justify-between text-[13px]">
                            <span className="font-medium text-subtle">
                                Omzet 7 hari terakhir
                            </span>
                            <span className="font-bold text-ink tabular-nums">
                                {formatRupiah(up.summary.revenue_7_days)}
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-[13px]">
                            <span className="font-medium text-subtle">
                                Total stok tersedia
                            </span>
                            <span className="font-bold text-ink tabular-nums">
                                {up.summary.available_stock} pcs
                            </span>
                        </div>
                        <div className="flex items-center justify-between text-[13px]">
                            <span className="font-medium text-subtle">
                                Titipan aktif
                            </span>
                            <span className="font-bold text-ink tabular-nums">
                                {up.summary.active_consignment_count} produk
                            </span>
                        </div>
                    </section>

                    <section className="flex flex-1 flex-col gap-3 rounded-[32px] bg-white p-6">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-base font-bold text-ink">
                                Petugas piket ditugaskan
                            </h3>
                            <button
                                type="button"
                                onClick={() => setOfficerOpen(true)}
                                className="rounded-full text-xs font-bold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35"
                            >
                                Ganti petugas
                            </button>
                        </div>

                        {picket ? (
                            <div className="flex items-center gap-3">
                                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-extrabold text-brand">
                                    {initialsOf(picket.name)}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-[13px] font-bold text-ink">
                                        {picket.name}
                                    </p>
                                    <p className="truncate text-xs font-medium text-subtle">
                                        {picket.email}
                                    </p>
                                </div>
                                <span className="shrink-0 rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
                                    Bertugas
                                </span>
                            </div>
                        ) : (
                            <Link
                                href="/admin-jurusan/picket-officer/create"
                                className="inline-flex h-10 w-fit items-center justify-center rounded-full bg-ink px-4 text-xs font-bold text-white"
                            >
                                Buat akun petugas piket
                            </Link>
                        )}

                        <p className="text-xs leading-relaxed font-medium text-subtle">
                            Hanya satu akun petugas piket yang dapat
                            mengoperasikan UP Jurusan ini.{' '}
                            <Link
                                href="/admin-jurusan/picket-officer/create"
                                className="font-bold text-brand hover:underline"
                            >
                                Kelola akun petugas
                            </Link>
                        </p>
                    </section>
                </div>
            </div>

            <ChangeOfficerDialog
                up={up}
                officers={picketOptions}
                open={officerOpen}
                onOpenChange={setOfficerOpen}
            />
        </WorkspacePage>
    );
}

AdminJurusanUpJurusan.layout = {
    breadcrumbs: [{ title: 'UP Jurusan', href: '/admin-jurusan/up-jurusan' }],
};
