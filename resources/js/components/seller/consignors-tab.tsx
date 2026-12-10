import { Link, router } from '@inertiajs/react';
import {
    Banknote,
    HandCoins,
    Handshake,
    Info,
    OctagonAlert,
    Package,
    PackageOpen,
    Percent,
    Tag,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { ReasonFormDialog } from '@/components/reason-form-dialog';
import {
    Kpi,
    rupiah,
    shortRupiah,
} from '@/components/seller/consignment-parts';
import { ConsignorDrawer } from '@/components/seller/consignor-drawer';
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
import {
    ModalChoice,
    ModalChoices,
    ModalHead,
    ModalNotice,
    ModalSummary,
} from '@/components/ui/modal-kit';
import type { ModalTone } from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { WorkspaceEmptyState, WorkspaceHeader } from '@/components/workspace';
import { avatarTone, initialsOf } from '@/lib/avatar-tone';
import {
    CONSIGNMENT_TAG,
    cutOf,
    paidNote,
    UNSOLD_LABEL,
} from '@/lib/store-consignment';
import type { StoreConsignment } from '@/lib/store-consignment';
import { cn } from '@/lib/utils';
import {
    decline,
    discount,
    end,
    leftovers,
    pay,
} from '@/routes/seller/consignors';
import { edit as editProduct } from '@/routes/seller/products';

/** SmeCart "Consignment": people who sell their goods in this store. */
export function ConsignorsTab({
    consignors,
    tabs,
}: {
    consignors: StoreConsignment[];
    tabs: ReactNode;
}) {
    const panelRef = useRef<HTMLElement>(null);
    const [selectedId, setSelectedId] = useState<number>();

    const applications = consignors.filter(
        (item) => item.status.code === 'applied',
    );
    const listed = consignors.filter(
        (item) =>
            ['offered', 'active'].includes(item.status.code) ||
            (item.status.code === 'ended' && item.sold > 0),
    );
    const active = consignors.filter((item) => item.status.code === 'active');
    const selected =
        listed.find((item) => item.id === selectedId) ?? listed[0] ?? null;
    const sum = (
        pick: (item: StoreConsignment) => number,
        items = consignors,
    ) => items.reduce((total, item) => total + pick(item), 0);

    const select = (item: StoreConsignment) => {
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
                description="Titip jual · siswa, guru, dan wali murid menjual barangnya lewat tokomu"
                actions={
                    <ConsignorDrawer>
                        <button
                            type="button"
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-[18px] text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <UserPlus className="size-4" aria-hidden="true" />
                            Tambah penitip
                        </button>
                    </ConsignorDrawer>
                }
            />

            {tabs}

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <Kpi
                    icon={HandCoins}
                    label="Harus dibayar"
                    value={shortRupiah(sum((item) => item.unpaid))}
                    highlight
                />
                <Kpi
                    icon={Users}
                    label="Penitip aktif"
                    value={new Set(
                        active.map(
                            (item) => item.consignor.id ?? item.consignor.name,
                        ),
                    ).size.toLocaleString('id-ID')}
                />
                <Kpi
                    icon={Package}
                    label="Barang di rak"
                    value={`${sum((item) => item.stock, active).toLocaleString('id-ID')} pcs`}
                />
                <Kpi
                    icon={Percent}
                    label="Komisi toko"
                    value={shortRupiah(sum((item) => item.commission))}
                />
            </div>

            <div
                className={cn(
                    'grid items-start gap-4',
                    selected && 'xl:grid-cols-[minmax(0,1fr)_340px]',
                )}
            >
                <div className="flex min-w-0 flex-col gap-4">
                    <section
                        aria-label="Daftar penitip"
                        className="flex flex-col gap-2 rounded-[32px] bg-white p-4"
                    >
                        {listed.length > 0 && (
                            <div className="hidden gap-3.5 px-4 py-1.5 text-[11px] font-bold tracking-[0.5px] text-subtle uppercase lg:flex">
                                <span className="min-w-0 flex-1">Penitip</span>
                                <span className="w-[110px]">Terjual</span>
                                <span className="w-11">Komisi</span>
                                <span className="w-[92px]">Sisa bayar</span>
                                <span className="w-[124px]">Status</span>
                            </div>
                        )}

                        {listed.length === 0 ? (
                            <WorkspaceEmptyState
                                icon={<Handshake className="size-5" />}
                                title="Belum ada penitip"
                                description="Tambahkan penitip, atau tunggu pengajuan dari siswa dan guru."
                            />
                        ) : (
                            listed.map((item) => (
                                <ConsignorRow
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
                                Bayaran penitip = penjualan lunas − komisi toko.
                            </p>
                        </div>
                    </section>

                    <section
                        aria-label="Pengajuan baru"
                        className="flex flex-col gap-2.5 rounded-[32px] bg-white p-5"
                    >
                        <div className="flex items-center gap-2">
                            <h2 className="text-[15px] font-extrabold text-ink">
                                Pengajuan baru
                            </h2>
                            <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#B45309]">
                                {applications.length} menunggu
                            </span>
                        </div>
                        {applications.length === 0 ? (
                            <p className="rounded-[28px] bg-[#F8FAFC] px-4 py-5 text-center text-xs font-medium text-subtle">
                                Belum ada yang mengajukan titip ke tokomu.
                            </p>
                        ) : (
                            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                {applications.map((item) => (
                                    <ApplicationCard
                                        key={item.id}
                                        item={item}
                                    />
                                ))}
                            </div>
                        )}
                    </section>
                </div>

                {selected && <Settlement ref={panelRef} item={selected} />}
            </div>
        </>
    );
}

function Avatar({
    item,
    className,
}: {
    item: StoreConsignment;
    className: string;
}) {
    const tone = avatarTone(item.consignor.id ?? item.id);

    return (
        <span
            className={cn(
                'grid shrink-0 place-items-center rounded-full font-extrabold',
                className,
            )}
            style={{ backgroundColor: tone.background, color: tone.color }}
            aria-hidden="true"
        >
            {initialsOf(item.consignor.name)}
        </span>
    );
}

function StatusTag({
    item,
    className,
}: {
    item: StoreConsignment;
    className?: string;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center justify-center rounded-full px-3 py-[5px] text-xs font-bold whitespace-nowrap',
                CONSIGNMENT_TAG[item.status.code],
                className,
            )}
        >
            {item.status.label}
        </span>
    );
}

function ConsignorRow({
    item,
    active,
    onSelect,
}: {
    item: StoreConsignment;
    active: boolean;
    onSelect: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            aria-pressed={active}
            aria-label={`Lihat titipan ${item.product_name} dari ${item.consignor.name}`}
            className={cn(
                'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-2 rounded-[28px] py-2 pr-2.5 pl-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:flex lg:rounded-full',
                active ? 'bg-brand-soft' : 'bg-[#F8FAFC] hover:bg-canvas',
            )}
        >
            <span className="flex min-w-0 items-center gap-2.5 lg:flex-1">
                <Avatar item={item} className="size-10 text-[13px]" />
                <span className="min-w-0">
                    <span className="block truncate text-[13px] font-bold text-ink">
                        {item.consignor.name} · {item.consignor.detail}
                    </span>
                    <span className="block truncate text-[11px] font-medium text-subtle">
                        {item.product_name} · {shortRupiah(item.price)}
                    </span>
                </span>
            </span>
            <span className="justify-self-end lg:hidden">
                <StatusTag item={item} />
            </span>
            <span className="px-2 text-xs font-semibold text-subtle tabular-nums lg:w-[110px] lg:px-0">
                {item.sold} terjual
            </span>
            <span className="hidden text-[13px] font-bold text-ink tabular-nums lg:block lg:w-11">
                {item.commission_rate ?? 0}%
            </span>
            <span className="justify-self-end text-[13px] font-extrabold text-ink tabular-nums lg:w-[92px]">
                {rupiah(item.unpaid)}
            </span>
            <span className="hidden lg:block lg:w-[124px]">
                <StatusTag item={item} className="w-full" />
            </span>
        </button>
    );
}

function ApplicationCard({ item }: { item: StoreConsignment }) {
    const firstName = item.consignor.name.split(' ')[0];

    return (
        <article className="flex flex-col gap-2.5 rounded-[28px] bg-[#F8FAFC] p-4">
            <div className="flex items-center gap-2.5">
                <Avatar item={item} className="size-9 text-xs" />
                <div className="min-w-0">
                    <p className="truncate text-[13px] font-bold text-ink">
                        {item.consignor.name} · {item.consignor.detail}
                    </p>
                    <p className="text-[11px] font-medium text-subtle">
                        {item.product_name} · {item.daily_quantity} pcs/hari ·{' '}
                        {shortRupiah(item.price)}
                    </p>
                </div>
            </div>
            {item.note && (
                <p className="line-clamp-3 text-[11px] leading-4 font-medium break-words text-subtle">
                    {item.note}
                </p>
            )}
            <div className="mt-auto flex gap-2">
                {/* SmeCart "Seller Consignment · Decline Application" */}
                <ReasonFormDialog
                    trigger={
                        <button
                            type="button"
                            className="inline-flex h-8 flex-1 items-center justify-center rounded-full border border-line bg-white text-xs font-bold text-ink transition-colors hover:bg-canvas focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            Tolak
                        </button>
                    }
                    form={decline.form(item.id)}
                    field="reason"
                    icon={X}
                    title={`Tolak pengajuan ${firstName}?`}
                    description={`${item.product_name} · ${item.daily_quantity} pcs per hari`}
                    reasons={[
                        'Terlalu mirip dengan menu kami',
                        'Belum ada label PIRT / halal',
                        'Rak sedang penuh',
                    ]}
                    messageLabel="Pesan"
                    messagePlaceholder="Kami sudah jual brownies sendiri. Coba produk lain ya!"
                    submitLabel="Tolak"
                />
                <ConsignorDrawer application={item}>
                    <button
                        type="button"
                        className="inline-flex h-8 flex-1 items-center justify-center rounded-full bg-ink text-xs font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        Terima
                    </button>
                </ConsignorDrawer>
            </div>
        </article>
    );
}

const PAY_LABEL = { cash: 'Tunai', transfer: 'Transfer' };

const shelfButton =
    'inline-flex h-9 flex-1 items-center justify-center rounded-full bg-canvas px-3 text-xs font-bold whitespace-nowrap text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none';

function Settlement({
    ref,
    item,
}: {
    ref: Ref<HTMLElement>;
    item: StoreConsignment;
}) {
    const [method, setMethod] = useState<'cash' | 'transfer'>('cash');
    const [percent, setPercent] = useState(20);
    const rate = item.commission_rate ?? 0;
    const active = item.status.code === 'active';
    const discounted = active && item.price_now < item.price;
    const lastPaid = paidNote(item);
    const lines = [
        { label: 'Penjualan lunas', value: rupiah(item.gross) },
        {
            label: `Komisi toko ${rate}%`,
            value: `− ${rupiah(item.commission)}`,
        },
        {
            label: 'Sudah dibayar',
            value: rupiah(item.paid),
            note: lastPaid && `Terakhir ${lastPaid}`,
        },
        {
            label: 'Dititip per hari',
            value: `${item.daily_quantity.toLocaleString('id-ID')} pcs`,
        },
        {
            label: 'Tidak laku',
            value: item.unsold ? UNSOLD_LABEL[item.unsold] : '-',
        },
        ...(discounted
            ? [
                  {
                      label: 'Harga hari ini',
                      value: rupiah(item.price_now),
                      note: `Normalnya ${rupiah(item.price)}`,
                  },
              ]
            : []),
    ];

    return (
        <section
            ref={ref}
            aria-label={`Titipan ${item.consignor.name}`}
            className="flex scroll-mt-20 flex-col gap-4 rounded-[32px] bg-white p-6 xl:sticky xl:top-5"
        >
            <div className="flex items-center gap-3">
                <Avatar item={item} className="size-[52px] text-base" />
                <div className="min-w-0">
                    <h2 className="truncate text-[17px] font-extrabold text-ink">
                        {item.consignor.name}
                    </h2>
                    <p className="truncate text-xs font-medium text-subtle">
                        {item.consignor.detail} · {item.product_name}
                    </p>
                </div>
            </div>

            <div>
                <p className="text-[13px] font-bold text-subtle">
                    Harus dibayar
                </p>
                <p className="text-[32px] leading-tight font-extrabold text-ink tabular-nums">
                    {rupiah(item.unpaid)}
                </p>
                <p className="text-xs font-medium text-subtle">
                    dari {item.sold} barang terjual
                </p>
            </div>

            <div
                className="flex h-4 overflow-hidden rounded-full bg-ink"
                role="img"
                aria-label={`Penitip ${100 - rate} persen, toko ${rate} persen`}
            >
                <span
                    className="h-full bg-brand"
                    style={{ width: `${100 - rate}%` }}
                />
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold">
                <span className="min-w-0 flex-1 text-[#4338CA]">
                    ● Penitip {100 - rate}%
                </span>
                <span className="text-ink">
                    ● Toko {rate}% · {rupiah(item.commission)}
                </span>
            </div>

            <dl className="flex flex-col gap-2">
                {lines.map((line) => (
                    <div
                        key={line.label}
                        className="flex items-center justify-between gap-3 rounded-[20px] bg-canvas px-4 py-2.5"
                    >
                        <dt className="shrink-0 text-xs font-medium text-subtle">
                            {line.label}
                        </dt>
                        <dd className="text-right text-xs font-bold text-ink tabular-nums">
                            {line.value}
                            {line.note && (
                                <span className="block text-[11px] font-medium text-subtle">
                                    {line.note}
                                </span>
                            )}
                        </dd>
                    </div>
                ))}
            </dl>

            {active && item.stock > 0 && (
                <div className="flex flex-col gap-2.5 rounded-[24px] border border-line p-4">
                    <p className="text-[13px] font-bold text-ink">
                        Sisa di rak {item.stock.toLocaleString('id-ID')} pcs
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {discounted ? (
                            <ConfirmDialog
                                icon={Tag}
                                title="Kembalikan harga normal?"
                                description={item.product_name}
                                url={discount(item.id).url}
                                data={{ percent: 0 }}
                                submitLabel="Harga normal"
                                body={
                                    <ModalSummary
                                        rows={[
                                            {
                                                label: 'Harga jual',
                                                value: rupiah(item.price),
                                                strong: true,
                                            },
                                        ]}
                                    />
                                }
                            >
                                <button type="button" className={shelfButton}>
                                    Harga normal
                                </button>
                            </ConfirmDialog>
                        ) : (
                            item.unsold === 'discount' && (
                                <ConfirmDialog
                                    icon={Tag}
                                    title="Beri diskon?"
                                    description={`${item.product_name} · sampai akhir hari ini`}
                                    url={discount(item.id).url}
                                    data={{ percent }}
                                    submitLabel="Beri diskon"
                                    disabled={!item.can_discount}
                                    body={
                                        <>
                                            <ModalChoices
                                                label="Besar diskon"
                                                columns={2}
                                            >
                                                {[10, 20, 30, 50].map(
                                                    (value) => (
                                                        <ModalChoice
                                                            key={value}
                                                            name="discount"
                                                            value={String(
                                                                value,
                                                            )}
                                                            checked={
                                                                percent ===
                                                                value
                                                            }
                                                            onChange={() =>
                                                                setPercent(
                                                                    value,
                                                                )
                                                            }
                                                            title={`${value}%`}
                                                            description={rupiah(
                                                                item.price -
                                                                    cutOf(
                                                                        item.price,
                                                                        value,
                                                                    ),
                                                            )}
                                                        />
                                                    ),
                                                )}
                                            </ModalChoices>
                                            {!item.can_discount && (
                                                <ModalNotice
                                                    icon={Info}
                                                    tone="warning"
                                                >
                                                    Penitip setuju diskon mulai
                                                    jam 13.00.
                                                </ModalNotice>
                                            )}
                                        </>
                                    }
                                >
                                    <button
                                        type="button"
                                        className={shelfButton}
                                    >
                                        Beri diskon
                                    </button>
                                </ConfirmDialog>
                            )
                        )}
                        <ConfirmDialog
                            icon={PackageOpen}
                            title="Kembalikan sisa barang?"
                            description={`${item.product_name} · ${item.stock} pcs`}
                            url={leftovers(item.id).url}
                            submitLabel="Kembalikan barang"
                            body={
                                <ModalNotice icon={Info} tone="info">
                                    Stoknya jadi 0 dan{' '}
                                    {item.consignor.id === null
                                        ? `kabari ${item.consignor.name} untuk mengambil barangnya.`
                                        : `${item.consignor.name} diberi tahu untuk mengambil barangnya.`}
                                </ModalNotice>
                            }
                        >
                            <button type="button" className={shelfButton}>
                                Kembalikan sisa
                            </button>
                        </ConfirmDialog>
                    </div>
                </div>
            )}

            {item.product_status === 'draft' && active && (
                <ModalNotice icon={Info} tone="info">
                    Produknya masih draf. Lengkapi lalu ajukan supaya bisa
                    dijual.
                </ModalNotice>
            )}

            <div className="flex flex-col gap-2">
                {item.unpaid > 0 && (
                    <fieldset className="mb-1 flex gap-1 rounded-full bg-canvas p-1">
                        <legend className="sr-only">Dibayar lewat</legend>
                        {(['cash', 'transfer'] as const).map((value) => (
                            <label
                                key={value}
                                className={cn(
                                    'flex-1 cursor-pointer rounded-full py-2 text-center text-xs font-bold transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand/35',
                                    method === value
                                        ? 'bg-white text-ink'
                                        : 'text-subtle hover:text-ink',
                                )}
                            >
                                <input
                                    type="radio"
                                    name="pay-method"
                                    value={value}
                                    checked={method === value}
                                    onChange={() => setMethod(value)}
                                    className="sr-only"
                                />
                                {PAY_LABEL[value]}
                            </label>
                        ))}
                    </fieldset>
                )}
                {item.unpaid > 0 && (
                    <ConfirmDialog
                        icon={Banknote}
                        title={`Bayar ${item.consignor.name}?`}
                        description={`${item.product_name} · ${PAY_LABEL[method].toLowerCase()}`}
                        url={pay(item.id).url}
                        data={{ amount: item.unpaid, method }}
                        submitLabel="Sudah dibayar"
                        body={
                            <>
                                <ModalSummary
                                    rows={[
                                        {
                                            label: 'Jumlah',
                                            value: rupiah(item.unpaid),
                                            strong: true,
                                        },
                                    ]}
                                />
                                <ModalNotice icon={Info} tone="info">
                                    {method === 'cash'
                                        ? 'Serahkan uangnya dulu, baru catat di sini.'
                                        : 'Transfer dulu ke rekening penitip, baru catat di sini.'}
                                </ModalNotice>
                            </>
                        }
                    >
                        <button
                            type="button"
                            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand text-sm font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                            <Banknote className="size-4" aria-hidden="true" />
                            Catat pembayaran
                        </button>
                    </ConfirmDialog>
                )}
                {item.product_id !== null && (
                    <Link
                        href={editProduct(item.product_id)}
                        className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-canvas text-sm font-bold text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        <Package className="size-4" aria-hidden="true" />
                        {item.product_status === 'draft'
                            ? 'Lengkapi produk'
                            : 'Kelola produk'}
                    </Link>
                )}
                {item.status.code !== 'ended' && (
                    <ConfirmDialog
                        icon={OctagonAlert}
                        tone="danger"
                        title={
                            item.status.code === 'offered'
                                ? 'Batalkan perjanjian?'
                                : 'Akhiri titipan ini?'
                        }
                        description={`${item.consignor.name} · ${item.product_name}`}
                        url={end(item.id).url}
                        submitLabel={
                            item.status.code === 'offered'
                                ? 'Batalkan perjanjian'
                                : 'Akhiri titipan'
                        }
                        body={
                            item.status.code === 'active' && (
                                <ModalNotice icon={OctagonAlert} tone="danger">
                                    Stok produknya jadi 0. Yang belum dibayar
                                    tetap tercatat.
                                </ModalNotice>
                            )
                        }
                    >
                        <button
                            type="button"
                            className="inline-flex h-10 items-center justify-center rounded-full text-[13px] font-bold text-[#B91C1C] transition-colors hover:bg-danger/10 focus-visible:ring-2 focus-visible:ring-danger focus-visible:outline-none"
                        >
                            {item.status.code === 'offered'
                                ? 'Batalkan perjanjian'
                                : 'Akhiri titipan'}
                        </button>
                    </ConfirmDialog>
                )}
            </div>
        </section>
    );
}

function ConfirmDialog({
    icon,
    tone = 'brand',
    title,
    description,
    url,
    data = {},
    body,
    submitLabel,
    disabled = false,
    children,
}: {
    icon: typeof Package;
    tone?: ModalTone;
    title: string;
    description: string;
    url: string;
    data?: Record<string, number | string>;
    body?: ReactNode;
    submitLabel: string;
    disabled?: boolean;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string>();

    const submit = () =>
        router.post(url, data, {
            preserveScroll: true,
            onStart: () => setSaving(true),
            onFinish: () => setSaving(false),
            onSuccess: () => setOpen(false),
            onError: (errors) => setError(Object.values(errors)[0]),
        });

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setError(undefined);
            }}
        >
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent>
                <ModalHead icon={icon} tone={tone}>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </ModalHead>
                {body}
                {error && (
                    <ModalNotice icon={OctagonAlert} tone="danger">
                        {error}
                    </ModalNotice>
                )}
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Kembali
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        variant={tone === 'danger' ? 'destructive' : 'default'}
                        onClick={submit}
                        disabled={saving || disabled}
                    >
                        {saving && <Spinner className="size-4" />}
                        {submitLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
