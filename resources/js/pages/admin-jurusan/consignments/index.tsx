import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    BadgeCheck,
    BookOpen,
    Check,
    ChevronRight,
    CircleAlert,
    CircleCheck,
    ClipboardCheck,
    Eye,
    Image as ImageIcon,
    Inbox,
    Package,
    Search,
    Send,
    Store,
    Wallet,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
} from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import {
    approve as approveConsignment,
    index as consignmentsIndex,
    reject as rejectConsignment,
    show as consignmentShow,
} from '@/routes/admin-jurusan/consignments';

type ConsignmentItem = {
    id: number;
    seller_name: string;
    seller_email?: string;
    product_name: string;
    product_image?: string | null;
    product_description?: string | null;
    unit_price?: number;
    up_jurusan_name: string;
    requested_quantity: number;
    received_quantity?: number;
    sold_quantity?: number;
    commission_rate?: number | null;
    created_at?: string | null;
    status: { code: string; label: string };
};

type Props = {
    upJurusanName?: string | null;
    picketName?: string | null;
    tabCounts?: {
        pending_approval: number;
        approved: number;
        on_sale: number;
        rejected: number;
    };
    consignments: {
        data: ConsignmentItem[];
        total: number;
        links?: { url: string | null; label: string; active: boolean }[];
    };
};

type TabKey = 'all' | 'pending_approval' | 'approved' | 'on_sale' | 'rejected';

function formatShortTime(value: string | null | undefined): string {
    if (!value) {
        return '-';
    }

    const d = new Date(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (d.toDateString() === today.toDateString()) {
        return new Intl.DateTimeFormat('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
        }).format(d);
    }

    if (d.toDateString() === yesterday.toDateString()) {
        return 'Kemarin';
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
    }).format(d);
}

function statusPillClass(code: string): string {
    if (code === 'pending_approval') {
        return 'bg-[#FEF3C7] text-[#92400E]';
    }

    if (code === 'approved') {
        return 'bg-brand-soft text-brand-strong';
    }

    if (code === 'received' || code === 'completed') {
        return 'bg-[#DCFCE7] text-[#15803D]';
    }

    return 'bg-[#FEE2E2] text-[#B91C1C]';
}

export default function AdminJurusanConsignments({
    upJurusanName,
    picketName,
    tabCounts,
    consignments,
}: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const [q, setQ] = useState('');
    const [tab, setTab] = useState<TabKey>('all');
    const [selectedId, setSelectedId] = useState<number | null>(
        consignments.data[0]?.id ?? null,
    );
    const [commissionRate, setCommissionRate] = useState('10');

    const counts = useMemo(() => {
        if (tabCounts) {
            return tabCounts;
        }

        const c = { pending_approval: 0, approved: 0, on_sale: 0, rejected: 0 };
        consignments.data.forEach((item) => {
            if (item.status.code === 'pending_approval') {
                c.pending_approval += 1;
            } else if (item.status.code === 'approved') {
                c.approved += 1;
            } else if (
                item.status.code === 'received' ||
                item.status.code === 'completed'
            ) {
                c.on_sale += 1;
            } else {
                c.rejected += 1;
            }
        });

        return c;
    }, [tabCounts, consignments.data]);

    const filtered = useMemo(() => {
        const needle = q.trim().toLowerCase();

        return consignments.data.filter((item) => {
            const matchTab =
                tab === 'all' ||
                (tab === 'pending_approval' &&
                    item.status.code === 'pending_approval') ||
                (tab === 'approved' && item.status.code === 'approved') ||
                (tab === 'on_sale' &&
                    (item.status.code === 'received' ||
                        item.status.code === 'completed')) ||
                (tab === 'rejected' &&
                    (item.status.code === 'rejected' ||
                        item.status.code === 'cancelled'));

            const matchSearch =
                !needle ||
                item.product_name.toLowerCase().includes(needle) ||
                item.seller_name.toLowerCase().includes(needle) ||
                item.up_jurusan_name.toLowerCase().includes(needle);

            return matchTab && matchSearch;
        });
    }, [consignments.data, tab, q]);

    const selected =
        filtered.find((item) => item.id === selectedId) ?? filtered[0] ?? null;
    const upLabel = upJurusanName ?? 'UP Jurusan';

    const tabs: Array<{ key: TabKey; label: string }> = [
        { key: 'all', label: `Semua · ${consignments.total}` },
        {
            key: 'pending_approval',
            label: `Permintaan baru · ${counts.pending_approval}`,
        },
        { key: 'approved', label: `Menunggu verifikasi · ${counts.approved}` },
        { key: 'on_sale', label: `Dijual · ${counts.on_sale}` },
        { key: 'rejected', label: `Ditolak · ${counts.rejected}` },
    ];

    const flowSteps = [
        { icon: Send, label: 'Seller ajukan titipan', active: false },
        { icon: BadgeCheck, label: 'Anda setujui', active: true },
        {
            icon: ClipboardCheck,
            label: 'Piket verifikasi barang',
            active: false,
        },
        { icon: Store, label: `Dijual di ${upLabel}`, active: false },
        { icon: Wallet, label: 'Pencairan ke seller', active: false },
    ];

    const parsedCommission = Math.min(
        100,
        Math.max(0, Number.parseInt(commissionRate || '10', 10) || 0),
    );
    const activeCommission = selected?.commission_rate ?? parsedCommission;
    const unitPrice = selected?.unit_price ?? 0;
    const upShare = Math.round((unitPrice * activeCommission) / 100);
    const sellerShare = Math.max(0, unitPrice - upShare);
    const selectedImage = productImageUrl(selected?.product_image ?? null);

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <Head title="Titip Barang" />

            <WorkspaceHeader
                title="Titip Barang"
                description={`Seller mengajukan produk untuk dititipkan di ${upLabel} · Anda menentukan mana yang layak masuk etalase`}
                actions={
                    <Dialog>
                        <DialogTrigger asChild>
                            <button
                                type="button"
                                className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-canvas"
                            >
                                <BookOpen
                                    className="size-[15px]"
                                    aria-hidden="true"
                                />
                                Aturan titipan
                            </button>
                        </DialogTrigger>
                        <DialogContent className="rounded-[28px] sm:max-w-md">
                            <DialogHeader>
                                <DialogTitle>
                                    Aturan Titip Barang {upLabel}
                                </DialogTitle>
                                <DialogDescription>
                                    Panduan persetujuan dan pencairan barang
                                    titipan seller.
                                </DialogDescription>
                            </DialogHeader>
                            <ul className="space-y-2.5 text-sm text-subtle">
                                <li className="rounded-[16px] bg-canvas p-3 text-ink">
                                    1. Seller mengajukan produk & jumlah stok
                                    titipan.
                                </li>
                                <li className="rounded-[16px] bg-canvas p-3 text-ink">
                                    2. Admin jurusan meninjau harga, deskripsi,
                                    dan menetapkan komisi (default 10%).
                                </li>
                                <li className="rounded-[16px] bg-canvas p-3 text-ink">
                                    3. Petugas piket memverifikasi fisik barang
                                    sebelum stok aktif di POS & katalog.
                                </li>
                                <li className="rounded-[16px] bg-canvas p-3 text-ink">
                                    4. Pencairan hasil penjualan dicatat dari
                                    halaman detail titipan.
                                </li>
                            </ul>
                        </DialogContent>
                    </Dialog>
                }
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            {/* 5-step Flow Strip (matches Dept Consignment in SmeCart.pen) */}
            <div className="hidden items-center justify-between gap-2 overflow-x-auto rounded-full bg-white px-5 py-3 xl:flex">
                {flowSteps.map((step, index) => {
                    const Icon = step.icon;

                    return (
                        <div
                            key={step.label}
                            className="flex shrink-0 items-center gap-2"
                        >
                            <span
                                className={cn(
                                    'grid size-7 place-items-center rounded-full',
                                    step.active
                                        ? 'bg-brand text-white'
                                        : 'bg-brand-soft text-brand',
                                )}
                            >
                                <Icon className="size-3.5" aria-hidden="true" />
                            </span>
                            <span
                                className={cn(
                                    'text-xs',
                                    step.active
                                        ? 'font-extrabold text-ink'
                                        : 'font-semibold text-subtle',
                                )}
                            >
                                {step.label}
                            </span>
                            {index < flowSteps.length - 1 && (
                                <ChevronRight
                                    className="ml-2 size-3.5 text-[#CBD5E1]"
                                    aria-hidden="true"
                                />
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Toolbar: Tabs + Search */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap gap-1 rounded-[24px] bg-white p-1 sm:rounded-full">
                    {tabs.map((item) => {
                        const active = tab === item.key;

                        return (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => setTab(item.key)}
                                className={cn(
                                    'rounded-full px-3.5 py-2 text-xs font-bold transition-colors',
                                    active
                                        ? 'bg-ink text-white'
                                        : 'text-subtle hover:text-ink',
                                )}
                            >
                                {item.label}
                            </button>
                        );
                    })}
                </div>

                <label className="flex h-11 w-full items-center gap-2 rounded-full bg-white px-4 focus-within:ring-2 focus-within:ring-brand lg:w-[260px]">
                    <Search
                        className="size-[15px] shrink-0 text-subtle"
                        aria-hidden="true"
                    />
                    <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Cari produk atau seller"
                        aria-label="Cari request titip"
                        className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-ink outline-none placeholder:text-subtle"
                    />
                    {q && (
                        <button
                            type="button"
                            onClick={() => setQ('')}
                            className="text-subtle hover:text-ink"
                            aria-label="Hapus pencarian"
                        >
                            <X className="size-3.5" />
                        </button>
                    )}
                </label>
            </div>

            {/* Master-Detail Body */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
                {/* Left: Requests Card */}
                <section className="flex min-w-0 flex-col gap-2 rounded-[32px] bg-white p-6">
                    {filtered.length === 0 ? (
                        <div className="flex flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-12 text-center">
                            <span className="grid size-12 place-items-center rounded-full bg-brand-soft text-brand">
                                <Inbox className="size-5" aria-hidden="true" />
                            </span>
                            <p className="mt-3 text-sm font-bold text-ink">
                                {consignments.data.length === 0
                                    ? 'Belum ada pengajuan titip barang'
                                    : 'Tidak ada hasil yang cocok'}
                            </p>
                            <p className="mt-1 text-xs text-subtle">
                                {consignments.data.length === 0
                                    ? 'Pengajuan seller akan muncul di sini setelah mereka mengajukan titip ke UP Jurusan.'
                                    : 'Coba ubah tab status atau kata kunci pencarian.'}
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="hidden grid-cols-[minmax(0,1fr)_70px_92px_74px_124px] gap-3 px-3.5 py-1 text-[11px] font-bold text-subtle sm:grid">
                                <span>Produk · seller</span>
                                <span>Qty</span>
                                <span>Harga jual</span>
                                <span>Masuk</span>
                                <span>Status</span>
                            </div>

                            <div className="flex flex-col gap-2">
                                {filtered.map((item) => {
                                    const isSelected = selected?.id === item.id;
                                    const thumb = productImageUrl(
                                        item.product_image ?? null,
                                    );

                                    return (
                                        <button
                                            key={item.id}
                                            type="button"
                                            onClick={() =>
                                                setSelectedId(item.id)
                                            }
                                            className={cn(
                                                'grid w-full grid-cols-1 items-center gap-2 rounded-[22px] border px-3.5 py-2.5 text-left transition-colors sm:grid-cols-[minmax(0,1fr)_70px_92px_74px_124px] sm:gap-3 sm:rounded-full',
                                                isSelected
                                                    ? 'border-brand bg-brand-soft'
                                                    : 'border-transparent bg-[#F8FAFC] hover:bg-canvas',
                                            )}
                                        >
                                            <span className="flex min-w-0 items-center gap-2.5">
                                                <span
                                                    className={cn(
                                                        'grid aspect-[3/4] w-9 shrink-0 place-items-center overflow-hidden rounded-[10px]',
                                                        isSelected
                                                            ? 'bg-white'
                                                            : 'bg-brand-soft',
                                                    )}
                                                >
                                                    {thumb ? (
                                                        <img
                                                            src={thumb}
                                                            alt={
                                                                item.product_name
                                                            }
                                                            className="size-full object-cover"
                                                        />
                                                    ) : (
                                                        <Package
                                                            className="size-4 text-brand"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-[13px] font-bold text-ink">
                                                        {item.product_name}
                                                    </span>
                                                    <span className="block truncate text-[11px] font-medium text-subtle">
                                                        {item.seller_name}
                                                    </span>
                                                </span>
                                            </span>
                                            <span className="text-[13px] font-medium text-ink tabular-nums">
                                                {item.requested_quantity} pcs
                                            </span>
                                            <span className="text-[13px] font-bold text-ink tabular-nums">
                                                {typeof item.unit_price ===
                                                'number'
                                                    ? formatRupiah(
                                                          item.unit_price,
                                                      )
                                                    : '-'}
                                            </span>
                                            <span className="text-[13px] font-medium text-subtle">
                                                {formatShortTime(
                                                    item.created_at,
                                                )}
                                            </span>
                                            <span>
                                                <span
                                                    className={cn(
                                                        'inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold',
                                                        statusPillClass(
                                                            item.status.code,
                                                        ),
                                                    )}
                                                >
                                                    {item.status.label}
                                                </span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    <div className="mt-auto pt-2">
                        <WorkspacePagination
                            links={consignments.links}
                            total={consignments.total}
                            itemLabel="titipan"
                        />
                    </div>
                </section>

                {/* Right: Request Detail Inspector Card */}
                <aside className="flex min-w-0 flex-col gap-3.5 rounded-[32px] bg-white p-6">
                    {selected ? (
                        <>
                            <div className="mx-auto flex aspect-[3/4] w-full max-w-[210px] flex-col items-center justify-center overflow-hidden rounded-[24px] bg-[#F1F5F9]">
                                {selectedImage ? (
                                    <img
                                        src={selectedImage}
                                        alt={selected.product_name}
                                        className="size-full object-cover"
                                    />
                                ) : (
                                    <div className="flex flex-col items-center gap-1.5 text-subtle">
                                        <ImageIcon
                                            className="size-7 text-[#94A3B8]"
                                            aria-hidden="true"
                                        />
                                        <span className="text-xs font-semibold">
                                            Foto produk dari seller
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                    <h2 className="text-xl font-extrabold text-ink">
                                        {selected.product_name}
                                    </h2>
                                    <span className="shrink-0 text-xs font-semibold text-subtle tabular-nums">
                                        #CS-
                                        {String(selected.id).padStart(4, '0')}
                                    </span>
                                </div>
                                <p className="text-[13px] font-medium text-subtle">
                                    {selected.seller_name}
                                    {selected.seller_email
                                        ? ` · ${selected.seller_email}`
                                        : ''}
                                </p>
                            </div>

                            <div className="space-y-2.5 rounded-[24px] bg-[#F8FAFC] p-4 text-[13px]">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-subtle">
                                        Jumlah pengajuan
                                    </span>
                                    <span className="font-extrabold text-ink tabular-nums">
                                        {selected.requested_quantity} pcs
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-subtle">
                                        Harga jual
                                    </span>
                                    <span className="font-extrabold text-ink tabular-nums">
                                        {formatRupiah(unitPrice)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-subtle">
                                        Bagian seller · {100 - activeCommission}
                                        %
                                    </span>
                                    <span className="font-extrabold text-ink tabular-nums">
                                        {formatRupiah(sellerShare)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-subtle">
                                        Komisi UP · {activeCommission}%
                                    </span>
                                    <span className="font-extrabold text-brand tabular-nums">
                                        {formatRupiah(upShare)}
                                    </span>
                                </div>
                                {selected.status.code !==
                                    'pending_approval' && (
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="font-medium text-subtle">
                                            Diterima / terjual
                                        </span>
                                        <span className="font-extrabold text-ink tabular-nums">
                                            {selected.received_quantity ?? 0} /{' '}
                                            {selected.sold_quantity ?? 0} pcs
                                        </span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-subtle">
                                        Verifikasi piket
                                    </span>
                                    <span className="truncate font-extrabold text-ink">
                                        {picketName ?? 'Petugas Piket'}
                                    </span>
                                </div>
                            </div>

                            <div className="space-y-2">
                                <p className="text-[11px] font-bold text-subtle">
                                    Pemeriksaan pengajuan
                                </p>
                                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                                    {selectedImage ? (
                                        <CircleCheck className="size-[15px] shrink-0 text-[#16A34A]" />
                                    ) : (
                                        <CircleAlert className="size-[15px] shrink-0 text-[#D97706]" />
                                    )}
                                    <span>
                                        {selectedImage
                                            ? 'Foto produk terlampir'
                                            : 'Foto produk belum tersedia'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                                    <CircleCheck className="size-[15px] shrink-0 text-[#16A34A]" />
                                    <span>
                                        Harga jual {formatRupiah(unitPrice)} per
                                        unit
                                    </span>
                                </div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                                    <CircleCheck className="size-[15px] shrink-0 text-[#16A34A]" />
                                    <span>
                                        Tujuan outlet {selected.up_jurusan_name}
                                    </span>
                                </div>
                            </div>

                            {selected.status.code === 'pending_approval' && (
                                <label className="flex items-center justify-between gap-3 rounded-[20px] bg-[#F8FAFC] px-4 py-2.5 text-xs font-bold text-ink">
                                    <span>Komisi UP (%)</span>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={commissionRate}
                                        onChange={(e) =>
                                            setCommissionRate(e.target.value)
                                        }
                                        className="h-8 w-20 rounded-full border border-line bg-white px-3 text-right text-xs font-extrabold text-ink outline-none focus:border-brand"
                                    />
                                </label>
                            )}

                            <div className="flex-1" />

                            <div className="flex items-start gap-2.5 rounded-[20px] bg-brand-soft px-3.5 py-3 text-xs font-semibold text-[#3730A3]">
                                <ClipboardCheck
                                    className="mt-0.5 size-4 shrink-0 text-brand"
                                    aria-hidden="true"
                                />
                                <span>
                                    Setelah Anda setujui,{' '}
                                    {picketName ?? 'petugas piket'} akan
                                    memeriksa kesesuaian fisik barang &
                                    menghitung stok sebelum dijual.
                                </span>
                            </div>

                            {selected.status.code === 'pending_approval' ? (
                                <div className="flex flex-wrap items-center gap-2">
                                    <Form
                                        {...approveConsignment.form(
                                            selected.id,
                                        )}
                                        disableWhileProcessing
                                        className="flex-1"
                                    >
                                        {({ processing }) => (
                                            <>
                                                <input
                                                    type="hidden"
                                                    name="commission_rate"
                                                    value={String(
                                                        parsedCommission,
                                                    )}
                                                />
                                                <button
                                                    type="submit"
                                                    disabled={processing}
                                                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-[13px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                                                >
                                                    <Check className="size-[15px]" />
                                                    {processing
                                                        ? 'Memproses...'
                                                        : 'Setujui'}
                                                </button>
                                            </>
                                        )}
                                    </Form>

                                    <RejectConsignmentDialog item={selected} />

                                    <Link
                                        href={consignmentShow(selected.id)}
                                        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-white px-4 text-[13px] font-bold text-ink transition-colors hover:bg-canvas"
                                    >
                                        <Eye className="size-[15px]" />
                                        Detail
                                    </Link>
                                </div>
                            ) : (
                                <Link
                                    href={consignmentShow(selected.id)}
                                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-[13px] font-bold text-white transition-opacity hover:opacity-90"
                                >
                                    <Eye className="size-[15px]" />
                                    Buka detail & pencairan
                                </Link>
                            )}
                        </>
                    ) : (
                        <div className="flex flex-1 flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] p-8 text-center">
                            <p className="text-sm font-bold text-ink">
                                Pilih pengajuan titipan
                            </p>
                            <p className="mt-1 text-xs text-subtle">
                                Klik salah satu baris di sebelah kiri untuk
                                memeriksa rincian dan menyetujui.
                            </p>
                        </div>
                    )}
                </aside>
            </div>
        </WorkspacePage>
    );
}

function RejectConsignmentDialog({ item }: { item: ConsignmentItem }) {
    const [open, setOpen] = useState(false);

    return (
        <AlertDialog open={open} onOpenChange={setOpen}>
            <AlertDialogTrigger asChild>
                <button
                    type="button"
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-white px-4 text-[13px] font-bold text-ink transition-colors hover:bg-[#FEE2E2]/50 hover:text-[#B91C1C]"
                >
                    <X className="size-[15px]" />
                    Tolak
                </button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-[28px]">
                <AlertDialogHeader>
                    <AlertDialogTitle>Tolak Request Titipan</AlertDialogTitle>
                    <AlertDialogDescription>
                        Berikan alasan penolakan untuk{' '}
                        <strong className="text-ink">
                            {item.product_name}
                        </strong>{' '}
                        dari{' '}
                        <strong className="text-ink">{item.seller_name}</strong>
                        .
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <Form
                    {...rejectConsignment.form(item.id)}
                    disableWhileProcessing
                    onSuccess={() => setOpen(false)}
                    className="space-y-4"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="space-y-2">
                                <Textarea
                                    name="rejection_reason"
                                    placeholder="Contoh: stok produk sejenis di UP masih penuh..."
                                    rows={3}
                                    required
                                />
                                {errors.rejection_reason && (
                                    <p className="text-xs font-medium text-[#B91C1C]">
                                        {errors.rejection_reason}
                                    </p>
                                )}
                            </div>
                            <AlertDialogFooter>
                                <AlertDialogCancel className="rounded-full">
                                    Batal
                                </AlertDialogCancel>
                                <Button
                                    type="submit"
                                    variant="destructive"
                                    disabled={processing}
                                    className="rounded-full"
                                >
                                    {processing
                                        ? 'Memproses...'
                                        : 'Konfirmasi Tolak'}
                                </Button>
                            </AlertDialogFooter>
                        </>
                    )}
                </Form>
            </AlertDialogContent>
        </AlertDialog>
    );
}

AdminJurusanConsignments.layout = {
    breadcrumbs: [{ title: 'Titip Barang', href: consignmentsIndex() }],
};
