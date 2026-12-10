import { Head, Link, usePage } from '@inertiajs/react';
import {
    BookOpen,
    Building2,
    Clock,
    HandCoins,
    Info,
    Package,
    Percent,
    Plus,
    Search,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Kpi,
    rupiah,
    shortRupiah,
} from '@/components/seller/consignment-parts';
import { ConsignorsTab } from '@/components/seller/consignors-tab';
import { ResubmitConsignmentDialog } from '@/components/seller/resubmit-consignment-dialog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { ModalHead, ModalRuleSection } from '@/components/ui/modal-kit';
import {
    WorkspaceEmptyState,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import { avatarTone, initialsOf } from '@/lib/avatar-tone';
import type { StoreConsignment } from '@/lib/store-consignment';
import { cn } from '@/lib/utils';
import { index as sellerConsignmentsIndex } from '@/routes/seller/consignments';
import {
    create as sellerProductsCreate,
    edit as sellerProductsEdit,
} from '@/routes/seller/products';

type ConsignmentStatus =
    | 'pending_approval'
    | 'approved'
    | 'received'
    | 'completed'
    | 'rejected'
    | 'cancelled';

type Consignment = {
    id: number;
    product_id: number;
    product_name: string;
    product_price: number;
    up_jurusan_id: number;
    up_jurusan_name: string;
    note: string | null;
    change_request: { items: string[]; message: string | null } | null;
    created_at: string | null;
    requested_quantity: number;
    received_quantity: number;
    sold_quantity: number;
    commission_rate: number | null;
    seller_earnings: number;
    paid_amount: number;
    unpaid_amount: number;
    status: { code: ConsignmentStatus; label: string };
};

type Props = {
    consignments: Consignment[];
    consignors: StoreConsignment[];
    commissionThisMonth: number;
};

const STATUS_TAG: Record<ConsignmentStatus, string> = {
    pending_approval: 'bg-[#FEF3C7] text-[#B45309]',
    approved: 'bg-[#DBEAFE] text-[#1D4ED8]',
    received: 'bg-brand-soft text-[#4338CA]',
    completed: 'bg-[#DCFCE7] text-[#15803D]',
    rejected: 'bg-[#FEE2E2] text-[#B91C1C]',
    cancelled: 'bg-line text-[#475569]',
};

const onShelf = (item: Consignment) =>
    item.status.code === 'received'
        ? Math.max(0, item.received_quantity - item.sold_quantity)
        : 0;

const supplied = (item: Consignment) =>
    item.received_quantity > 0
        ? item.received_quantity
        : item.requested_quantity;

/** UP Jurusan's cut implied by the seller's share and the commission rate. */
function commissionOf(item: Consignment) {
    const rate = item.commission_rate ?? 0;

    if (rate <= 0 || rate >= 100) {
        return 0;
    }

    return Math.round((item.seller_earnings * rate) / (100 - rate));
}

function sinceLabel(value: string | null) {
    if (!value) {
        return null;
    }

    return new Intl.DateTimeFormat('id-ID', {
        month: 'short',
        year: 'numeric',
    }).format(new Date(value));
}

export default function SellerConsignments({ consignors, ...props }: Props) {
    const atStore = usePage().url.includes('tab=consignors');
    const waiting = consignors.filter(
        (item) => item.status.code === 'applied',
    ).length;
    const tabs = (
        <nav aria-label="Jenis titipan" className="flex flex-wrap gap-2">
            {[
                { label: 'Titip ke UP Jurusan', active: !atStore },
                {
                    label: 'Penitip di tokomu',
                    active: atStore,
                    tab: 'consignors',
                    count: waiting,
                },
            ].map(({ label, active, tab, count = 0 }) => (
                <Link
                    key={label}
                    href={sellerConsignmentsIndex({ query: { tab } })}
                    preserveScroll
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                        'inline-flex h-10 items-center gap-2 rounded-full px-[18px] text-[13px] font-bold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                        active
                            ? 'bg-brand text-white'
                            : 'bg-white text-ink hover:bg-white/70',
                    )}
                >
                    {label}
                    {count > 0 && (
                        <span
                            className={cn(
                                'rounded-full px-2 py-0.5 text-[11px] tabular-nums',
                                active
                                    ? 'bg-white/20'
                                    : 'bg-[#FEF3C7] text-[#B45309]',
                            )}
                        >
                            {count}
                        </span>
                    )}
                </Link>
            ))}
        </nav>
    );

    return (
        <WorkspacePage className="space-y-[18px]">
            <Head title="Titip Barang" />
            {atStore ? (
                <ConsignorsTab consignors={consignors} tabs={tabs} />
            ) : (
                <UpConsignments {...props} tabs={tabs} />
            )}
        </WorkspacePage>
    );
}

function UpConsignments({
    consignments,
    commissionThisMonth = 0,
    tabs,
}: Omit<Props, 'consignors'> & { tabs: React.ReactNode }) {
    const [q, setQ] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const searchRef = useRef<HTMLInputElement>(null);
    const panelRef = useRef<HTMLElement>(null);
    const [selectedId, setSelectedId] = useState<number>();

    useEffect(() => {
        if (searchOpen) {
            searchRef.current?.focus();
        }
    }, [searchOpen]);

    const listed = useMemo(() => {
        const needle = q.trim().toLowerCase();

        return consignments.filter(
            (item) =>
                item.status.code !== 'pending_approval' &&
                (!needle ||
                    item.product_name.toLowerCase().includes(needle) ||
                    item.up_jurusan_name.toLowerCase().includes(needle)),
        );
    }, [consignments, q]);
    const pending = consignments.filter(
        (item) => item.status.code === 'pending_approval',
    );
    const selected =
        listed.find((item) => item.id === selectedId) ?? listed[0] ?? null;

    const unpaidTotal = consignments.reduce(
        (sum, item) => sum + item.unpaid_amount,
        0,
    );
    const partners = new Set(
        consignments
            .filter((item) =>
                ['approved', 'received'].includes(item.status.code),
            )
            .map((item) => item.up_jurusan_id),
    ).size;
    const shelfTotal = consignments.reduce(
        (sum, item) => sum + onShelf(item),
        0,
    );
    const active = consignments.filter(
        (item) =>
            !['completed', 'rejected', 'cancelled'].includes(item.status.code),
    ).length;

    const select = (item: Consignment) => {
        setSelectedId(item.id);

        if (window.matchMedia('(max-width: 1279px)').matches) {
            requestAnimationFrame(() =>
                panelRef.current?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                }),
            );
        }
    };

    return (
        <>
            <WorkspaceHeader
                title="Titip Barang"
                description={`Titip jual lewat UP Jurusan · ${active} titipan aktif · dicairkan oleh admin UP`}
                actions={
                    <>
                        {searchOpen ? (
                            <div className="relative">
                                <Search
                                    className="pointer-events-none absolute top-1/2 left-[18px] size-4 -translate-y-1/2 text-ink"
                                    aria-hidden="true"
                                />
                                <input
                                    ref={searchRef}
                                    value={q}
                                    onChange={(event) =>
                                        setQ(event.target.value)
                                    }
                                    type="search"
                                    placeholder="Produk atau UP Jurusan…"
                                    aria-label="Cari titipan"
                                    className="h-11 w-60 rounded-full border border-transparent bg-white pr-10 pl-11 text-[13px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-[#94A3B8] focus-visible:border-brand"
                                />
                                <button
                                    type="button"
                                    aria-label="Tutup pencarian"
                                    onClick={() => {
                                        setSearchOpen(false);
                                        setQ('');
                                    }}
                                    className="absolute top-1/2 right-3 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-subtle hover:bg-canvas hover:text-ink"
                                >
                                    <X
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setSearchOpen(true)}
                                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                <Search className="size-4" aria-hidden="true" />
                                Cari titipan
                            </button>
                        )}
                        <ConsignmentRules />
                        <Link
                            href={sellerProductsCreate()}
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-[18px] text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <Plus className="size-4" aria-hidden="true" />
                            Tambah produk titipan
                        </Link>
                    </>
                }
            />

            {tabs}

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Kpi
                    icon={HandCoins}
                    label="Belum dicairkan"
                    value={shortRupiah(unpaidTotal)}
                    highlight
                />
                <Kpi
                    icon={Building2}
                    label="UP Jurusan mitra"
                    value={partners.toLocaleString('id-ID')}
                />
                <Kpi
                    icon={Package}
                    label="Barang di rak"
                    value={`${shelfTotal.toLocaleString('id-ID')} pcs`}
                />
                <Kpi
                    icon={Percent}
                    label="Potongan UP bulan ini"
                    value={shortRupiah(commissionThisMonth)}
                />
            </div>

            <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
                <div className="flex min-w-0 flex-col gap-4">
                    <section
                        aria-label="Daftar titipan"
                        className="flex flex-col gap-2 rounded-[32px] bg-white p-4"
                    >
                        <div className="hidden gap-3.5 px-4 py-1.5 text-[11px] font-bold tracking-[0.5px] text-subtle uppercase lg:flex">
                            <span className="min-w-0 flex-1">
                                Produk titipan
                            </span>
                            <span className="w-[170px]">Terjual / dititip</span>
                            <span className="w-11">Potong</span>
                            <span className="w-[92px]">Belum cair</span>
                            <span className="w-[116px]">Status</span>
                        </div>

                        {listed.length === 0 ? (
                            <WorkspaceEmptyState
                                icon={<Package className="size-5" />}
                                title={
                                    q.trim()
                                        ? 'Titipan tidak ditemukan'
                                        : 'Belum ada titipan berjalan'
                                }
                                description={
                                    q.trim()
                                        ? 'Coba kata kunci lain.'
                                        : 'Tambahkan produk dengan metode titip UP Jurusan untuk mulai menitip barang.'
                                }
                                action={
                                    q.trim()
                                        ? undefined
                                        : {
                                              label: 'Tambah Produk',
                                              href: sellerProductsCreate().url,
                                          }
                                }
                            />
                        ) : (
                            listed.map((item) => (
                                <ConsignmentRow
                                    key={item.id}
                                    item={item}
                                    active={selected?.id === item.id}
                                    onSelect={() => select(item)}
                                />
                            ))
                        )}

                        <div className="flex justify-center pt-1.5 lg:justify-end">
                            <p className="inline-flex items-center gap-2 rounded-full bg-canvas px-3.5 py-2 text-xs font-medium text-subtle">
                                <Info
                                    className="size-3.5 shrink-0"
                                    aria-hidden="true"
                                />
                                Bagian kamu = penjualan lunas − potongan UP.
                                Dicairkan oleh admin UP Jurusan.
                            </p>
                        </div>
                    </section>

                    <section
                        aria-label="Pengajuan titip"
                        className="flex flex-col gap-2.5 rounded-[32px] bg-white p-5"
                    >
                        <div className="flex items-center gap-2">
                            <h2 className="text-[15px] font-extrabold text-ink">
                                Pengajuan titip
                            </h2>
                            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                                {pending.length} menunggu
                            </span>
                        </div>
                        {pending.length === 0 ? (
                            <p className="rounded-[28px] bg-[#F8FAFC] px-4 py-5 text-center text-xs font-medium text-subtle">
                                Tidak ada pengajuan yang menunggu persetujuan UP
                                Jurusan.
                            </p>
                        ) : (
                            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                {pending.map((item) => (
                                    <PendingCard key={item.id} item={item} />
                                ))}
                            </div>
                        )}
                    </section>
                </div>

                {selected && <SettlementPanel ref={panelRef} item={selected} />}
            </div>
        </>
    );
}

function StatusTag({
    item,
    className,
}: {
    item: Consignment;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center justify-center rounded-full px-3 py-[5px] text-xs font-bold whitespace-nowrap',
                STATUS_TAG[item.status.code],
                className,
            )}
        >
            {item.status.code === 'received' ? 'Di rak' : item.status.label}
        </span>
    );
}

function upInitials(name: string) {
    const core = name.replace(/^UP\s+/i, '').trim();

    return core.includes(' ')
        ? initialsOf(core)
        : core.slice(0, 2).toUpperCase() || 'UP';
}

function UpAvatar({ item, size }: { item: Consignment; size: 'md' | 'lg' }) {
    const tone = avatarTone(item.up_jurusan_id);

    return (
        <span
            className={cn(
                'grid shrink-0 place-items-center rounded-full font-extrabold',
                size === 'md' ? 'size-10 text-[13px]' : 'size-[52px] text-base',
            )}
            style={{ backgroundColor: tone.background, color: tone.color }}
            aria-hidden="true"
        >
            {upInitials(item.up_jurusan_name)}
        </span>
    );
}

function ConsignmentRow({
    item,
    active,
    onSelect,
}: {
    item: Consignment;
    active: boolean;
    onSelect: () => void;
}) {
    const total = supplied(item);
    const progress =
        total > 0 ? Math.min(100, (item.sold_quantity / total) * 100) : 0;

    return (
        <button
            type="button"
            onClick={onSelect}
            aria-pressed={active}
            aria-label={`Lihat bagi hasil ${item.product_name} di ${item.up_jurusan_name}`}
            className={cn(
                'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-2 rounded-[28px] py-2 pr-2.5 pl-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:flex lg:rounded-full',
                active ? 'bg-brand-soft' : 'bg-[#F8FAFC] hover:bg-canvas',
            )}
        >
            <span className="flex min-w-0 items-center gap-2.5 lg:flex-1">
                <UpAvatar item={item} size="md" />
                <span className="min-w-0">
                    <span className="block truncate text-[13px] font-bold text-ink">
                        {item.product_name}
                    </span>
                    <span className="block truncate text-[11px] font-medium text-subtle">
                        {item.up_jurusan_name} ·{' '}
                        {shortRupiah(item.product_price)}
                    </span>
                </span>
            </span>
            <span className="justify-self-end lg:hidden">
                <StatusTag item={item} />
            </span>
            <span className="col-span-2 flex flex-col gap-[5px] px-2 lg:w-[170px] lg:px-0">
                <span className="h-2 overflow-hidden rounded-full bg-line">
                    <span
                        className="block h-full rounded-full bg-brand"
                        style={{ width: `${progress}%` }}
                    />
                </span>
                <span className="text-[11px] font-semibold text-subtle tabular-nums">
                    {item.sold_quantity} dari {total} terjual
                </span>
            </span>
            <span className="hidden text-[13px] font-bold text-ink tabular-nums lg:block lg:w-11">
                {item.commission_rate ?? 0}%
            </span>
            <span className="col-span-2 px-2 text-[13px] font-extrabold text-ink tabular-nums lg:w-[92px] lg:px-0">
                <span className="text-[11px] font-medium text-subtle lg:hidden">
                    Belum cair{' '}
                </span>
                {rupiah(item.unpaid_amount)}
            </span>
            <span className="hidden lg:block lg:w-[116px]">
                <StatusTag item={item} className="w-full" />
            </span>
        </button>
    );
}

function PendingCard({ item }: { item: Consignment }) {
    return (
        <article className="flex flex-col gap-2.5 rounded-[28px] bg-[#F8FAFC] p-4">
            <div className="flex items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-ink">
                    <Package className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold text-ink">
                        {item.product_name}
                    </p>
                    <p className="truncate text-[11px] font-medium text-subtle">
                        {item.up_jurusan_name} · {item.requested_quantity} pcs
                    </p>
                </div>
            </div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#B45309]">
                <Clock className="size-3" aria-hidden="true" />
                {item.change_request
                    ? 'Perubahan diminta'
                    : 'Menunggu persetujuan admin UP'}
            </p>
            {item.change_request && (
                <div className="rounded-[16px] bg-[#FEF3C7] px-3 py-2 text-[11px] leading-4 text-[#92400E]">
                    <p className="font-bold">
                        {item.change_request.items.join(', ')}
                    </p>
                    {item.change_request.message && (
                        <p>{item.change_request.message}</p>
                    )}
                </div>
            )}
            {item.note && (
                <p className="line-clamp-2 text-[11px] font-medium text-subtle">
                    {item.note}
                </p>
            )}
            <Link
                href={sellerProductsEdit(item.product_id)}
                className="inline-flex h-8 items-center justify-center rounded-full bg-ink text-xs font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
            >
                Lihat produk
            </Link>
            {item.change_request && (
                <ResubmitConsignmentDialog
                    consignment={item}
                    request={item.change_request}
                >
                    <button
                        type="button"
                        className="inline-flex h-8 items-center justify-center rounded-full border border-line bg-white text-xs font-bold text-ink transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        Perbarui pengajuan
                    </button>
                </ResubmitConsignmentDialog>
            )}
        </article>
    );
}

function SettlementPanel({
    ref,
    item,
}: {
    ref: React.Ref<HTMLElement>;
    item: Consignment;
}) {
    const rate = item.commission_rate ?? 0;
    const commission = commissionOf(item);
    const gross = item.seller_earnings + commission;
    const sellerShare =
        gross > 0 ? (item.seller_earnings / gross) * 100 : 100 - rate;
    const since = sinceLabel(item.created_at);

    const lines = [
        {
            label: 'Penjualan lunas',
            value: rupiah(gross),
        },
        { label: `Potongan UP ${rate}%`, value: `− ${rupiah(commission)}` },
        { label: 'Sudah dicairkan', value: rupiah(item.paid_amount) },
        {
            label: 'Masih di rak',
            value: `${onShelf(item).toLocaleString('id-ID')} pcs`,
        },
    ];

    return (
        <section
            ref={ref}
            aria-label={`Bagi hasil ${item.product_name}`}
            className="flex scroll-mt-20 flex-col gap-4 rounded-[32px] bg-white p-6 xl:sticky xl:top-5 xl:min-h-[calc(100dvh-14rem)]"
        >
            <div className="flex items-center gap-3">
                <UpAvatar item={item} size="lg" />
                <div className="min-w-0">
                    <h2 className="truncate text-[17px] font-extrabold text-ink">
                        {item.product_name}
                    </h2>
                    <p className="truncate text-xs font-medium text-subtle">
                        {item.up_jurusan_name}
                        {since ? ` · sejak ${since}` : ''}
                    </p>
                </div>
            </div>

            <div>
                <p className="text-[13px] font-bold text-subtle">
                    Belum dicairkan
                </p>
                <p className="text-[32px] leading-tight font-extrabold text-ink tabular-nums">
                    {rupiah(item.unpaid_amount)}
                </p>
                <p className="text-xs font-medium text-subtle">
                    dari bagian kamu {rupiah(item.seller_earnings)}
                </p>
            </div>

            <div
                className="flex h-4 overflow-hidden rounded-full bg-ink"
                role="img"
                aria-label={`Bagian kamu ${Math.round(sellerShare)} persen, UP Jurusan ${rate} persen`}
            >
                <span
                    className="h-full bg-brand"
                    style={{ width: `${sellerShare}%` }}
                />
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="min-w-0 flex-1 text-[#4338CA]">
                    ● Kamu {Math.round(sellerShare)}%
                </span>
                <span className="text-ink">
                    ● UP {rate}% · {rupiah(commission)}
                </span>
            </div>

            <dl className="flex flex-col gap-2">
                {lines.map((line) => (
                    <div
                        key={line.label}
                        className="flex items-center gap-3 rounded-full bg-canvas px-4 py-2.5"
                    >
                        <dt className="min-w-0 flex-1 truncate text-xs font-medium text-subtle">
                            {line.label}
                        </dt>
                        <dd className="text-xs font-bold text-ink tabular-nums">
                            {line.value}
                        </dd>
                    </div>
                ))}
            </dl>

            <div className="mt-auto flex flex-col gap-2 pt-2">
                <p className="flex items-center justify-center gap-2 rounded-full bg-canvas px-4 py-2.5 text-xs font-semibold text-subtle">
                    <Info className="size-3.5 shrink-0" aria-hidden="true" />
                    Pencairan oleh admin UP Jurusan
                </p>
                <Link
                    href={sellerProductsEdit(item.product_id)}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand text-sm font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                    <Package className="size-4" aria-hidden="true" />
                    Kelola produk
                </Link>
            </div>
        </section>
    );
}

SellerConsignments.layout = {
    breadcrumbs: [{ title: 'Titip Barang', href: sellerConsignmentsIndex() }],
};

/** SmeCart "Seller Consignment · Agreement Template". */
function ConsignmentRules() {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <button
                    type="button"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <BookOpen className="size-4" aria-hidden="true" />
                    Aturan titip
                </button>
            </DialogTrigger>
            <DialogContent variant="drawer">
                <ModalHead icon={BookOpen}>
                    <DialogTitle>Aturan titip barang</DialogTitle>
                    <DialogDescription>
                        Berlaku setiap kali kamu menitip ke UP Jurusan
                    </DialogDescription>
                </ModalHead>
                <ModalRuleSection
                    title="Yang perlu kamu lakukan"
                    rules={[
                        'Ajukan produk beserta jumlah titip, lalu tunggu persetujuan admin jurusan',
                        'Serahkan barang ke counter UP Jurusan setelah disetujui',
                        'Pastikan jumlah yang diserahkan sama dengan yang diajukan',
                    ]}
                />
                <ModalRuleSection
                    title="Belum bisa dijual"
                    tone="blocked"
                    rules={[
                        'Barang yang belum diperiksa dan diterima petugas piket',
                        'Titipan yang masih menunggu persetujuan',
                    ]}
                />
                <ModalRuleSection
                    title="Pencairan"
                    rules={[
                        'Komisi UP ditetapkan admin jurusan saat titipan disetujui',
                        'Bagian kamu dihitung dari penjualan lunas dan dicairkan admin jurusan',
                    ]}
                />
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Tutup
                        </Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
