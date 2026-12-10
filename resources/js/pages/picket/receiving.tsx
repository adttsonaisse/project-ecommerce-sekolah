import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Inbox,
    Info,
    Loader2,
    Minus,
    Package,
    PackageCheck,
    Undo2,
    Plus,
    Store,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { ReasonFormDialog } from '@/components/reason-form-dialog';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    ModalHead,
    ModalNotice,
    ModalReason,
    OTHER_REASON,
    joinReason,
} from '@/components/ui/modal-kit';
import {
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import { returnMethod as returnGoods } from '@/routes/picket/up-jurusan/consignments';

type Consignment = {
    id: number;
    seller_name: string;
    product_name: string;
    requested_quantity: number;
    received_quantity: number;
    sold_quantity?: number;
    image?: string | null;
    unit_price?: number;
    commission_rate?: number;
    note?: string | null;
    created_at?: string | null;
    updated_at?: string | null;
    status: { code: string; label: string };
};

type Props = {
    up_jurusan: { id: number; name: string } | null;
    consignments: Consignment[];
};

type FilterTab = 'waiting' | 'received' | 'returned';

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

const formatShortTime = (value?: string | null) => {
    if (!value) {
        return '—';
    }

    const date = new Date(value);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();

    if (isToday) {
        return new Intl.DateTimeFormat('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
        }).format(date);
    }

    return new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
    }).format(date);
};

function getConsignmentIdFromUrl(pageUrl: string): number | null {
    try {
        const raw = new URL(pageUrl, 'http://localhost').searchParams.get(
            'consignment',
        );

        if (!raw) {
            return null;
        }

        const parsed = Number(raw);

        return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } catch {
        return null;
    }
}

export default function PicketReceiving({ up_jurusan, consignments }: Props) {
    const { flash, url } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
        url?: string;
    };
    const currentUrl = usePage().url || url || '';

    const awaitingReceive = useMemo(
        () =>
            consignments.filter((consignment) => isAwaitingGoods(consignment)),
        [consignments],
    );

    const receivedList = useMemo(
        () =>
            consignments.filter(
                (consignment) =>
                    consignment.received_quantity > 0 ||
                    consignment.status.code === 'received' ||
                    consignment.status.code === 'completed',
            ),
        [consignments],
    );

    const returnedList = useMemo(
        () =>
            consignments.filter(
                (consignment) =>
                    consignment.status.code === 'rejected' ||
                    consignment.status.code === 'cancelled',
            ),
        [consignments],
    );

    const history = useMemo(
        () =>
            consignments
                .filter(
                    (c) =>
                        c.received_quantity > 0 || c.status.code !== 'approved',
                )
                .slice(0, 6),
        [consignments],
    );

    const initialSelectedId = useMemo(() => {
        const fromUrl = getConsignmentIdFromUrl(currentUrl);

        if (fromUrl && awaitingReceive.some((item) => item.id === fromUrl)) {
            return fromUrl;
        }

        return awaitingReceive[0]?.id ?? null;
    }, [awaitingReceive, currentUrl]);

    const [filterTab, setFilterTab] = useState<FilterTab>('waiting');
    const [selectedId, setSelectedId] = useState<number | null>(
        initialSelectedId,
    );
    const [countedByConsignment, setCountedByConsignment] = useState<
        Record<number, number>
    >({});
    const [noteByConsignment, setNoteByConsignment] = useState<
        Record<number, string>
    >({});

    const selected = useMemo(() => {
        if (awaitingReceive.length === 0) {
            return null;
        }

        return (
            awaitingReceive.find((item) => item.id === selectedId) ??
            awaitingReceive[0]
        );
    }, [awaitingReceive, selectedId]);

    const [shortOpen, setShortOpen] = useState(false);
    const remaining = selected
        ? Math.max(1, selected.requested_quantity - selected.received_quantity)
        : 0;
    const counted = selected
        ? Math.min(
              remaining,
              Math.max(1, countedByConsignment[selected.id] ?? remaining),
          )
        : 0;
    const note = selected ? (noteByConsignment[selected.id] ?? '') : '';

    const setCounted = (next: number) => {
        if (!selected) {
            return;
        }

        const clamped = Math.min(remaining, Math.max(1, next));
        setCountedByConsignment((prev) => ({
            ...prev,
            [selected.id]: clamped,
        }));
    };

    const setNote = (next: string) => {
        if (!selected) {
            return;
        }

        setNoteByConsignment((prev) => ({ ...prev, [selected.id]: next }));
    };

    const handleResetPanel = () => {
        if (!selected) {
            return;
        }

        setCountedByConsignment((prev) => ({
            ...prev,
            [selected.id]: remaining,
        }));
        setNoteByConsignment((prev) => ({ ...prev, [selected.id]: '' }));
    };

    const displayedRows =
        filterTab === 'waiting'
            ? awaitingReceive
            : filterTab === 'received'
              ? receivedList
              : returnedList;

    const unitPrice = selected?.unit_price ?? 0;
    const commissionRate = selected?.commission_rate ?? 0;
    const sellerUnitShare = Math.round(
        unitPrice * ((100 - commissionRate) / 100),
    );
    const selectedImage = productImageUrl(selected?.image);
    const shortage = selected ? Math.max(0, remaining - counted) : 0;

    return (
        <WorkspacePage className="md:space-y-[18px]">
            <Head title="Terima Barang Titipan" />

            <WorkspaceHeader
                title="Terima Barang"
                description="Hitung dan periksa barang titipan sebelum mulai dijual di POS"
                actions={
                    <>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink">
                            <Store className="size-4" aria-hidden="true" />
                            {up_jurusan?.name ?? 'UP Jurusan'}
                        </span>
                        <span className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-semibold text-ink">
                            <span
                                className={cn(
                                    'size-2 rounded-full',
                                    awaitingReceive.length > 0
                                        ? 'bg-brand'
                                        : 'bg-[#16A34A]',
                                )}
                                aria-hidden="true"
                            />
                            {awaitingReceive.length > 0
                                ? `${awaitingReceive.length} menunggu dicek`
                                : 'Semua diterima'}
                        </span>
                    </>
                }
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_400px]">
                {/* Kolom kiri: Antrian & Riwayat */}
                <div className="min-w-0 space-y-4">
                    <section className="flex flex-col gap-3.5 rounded-[32px] bg-white p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="font-heading text-base font-bold text-ink">
                                {filterTab === 'waiting'
                                    ? 'Menunggu diterima'
                                    : filterTab === 'received'
                                      ? 'Sudah diterima'
                                      : 'Ditolak / dibatalkan'}
                            </h2>

                            <div className="flex flex-wrap gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setFilterTab('waiting')}
                                    className={cn(
                                        'inline-flex h-8 items-center rounded-full px-3 text-xs font-bold transition-colors',
                                        filterTab === 'waiting'
                                            ? 'bg-ink text-white'
                                            : 'bg-canvas text-ink hover:bg-line',
                                    )}
                                >
                                    Menunggu {awaitingReceive.length}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFilterTab('received')}
                                    className={cn(
                                        'inline-flex h-8 items-center rounded-full px-3 text-xs font-bold transition-colors',
                                        filterTab === 'received'
                                            ? 'bg-ink text-white'
                                            : 'bg-canvas text-ink hover:bg-line',
                                    )}
                                >
                                    Diterima {receivedList.length}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFilterTab('returned')}
                                    className={cn(
                                        'inline-flex h-8 items-center rounded-full px-3 text-xs font-bold transition-colors',
                                        filterTab === 'returned'
                                            ? 'bg-ink text-white'
                                            : 'bg-canvas text-ink hover:bg-line',
                                    )}
                                >
                                    Ditolak / Batal {returnedList.length}
                                </button>
                            </div>
                        </div>

                        {displayedRows.length === 0 ? (
                            <div className="flex flex-col items-center justify-center rounded-[24px] bg-[#F8FAFC] px-4 py-10 text-center">
                                <Inbox
                                    className="size-6 text-subtle"
                                    aria-hidden="true"
                                />
                                <p className="mt-2 text-sm font-bold text-ink">
                                    {filterTab === 'waiting'
                                        ? 'Tidak ada barang yang menunggu'
                                        : 'Belum ada data di kategori ini'}
                                </p>
                                <p className="mt-1 text-xs font-medium text-subtle">
                                    {filterTab === 'waiting'
                                        ? 'Semua barang yang disetujui sudah diterima penuh.'
                                        : 'Data titipan akan tampil di sini.'}
                                </p>
                                {filterTab === 'waiting' && (
                                    <Link
                                        href="/picket/pos"
                                        className="mt-4 inline-flex h-9 items-center rounded-full bg-ink px-4 text-xs font-bold text-white"
                                    >
                                        Buka POS
                                    </Link>
                                )}
                            </div>
                        ) : (
                            <div className="flex flex-col gap-2">
                                <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_84px_76px_100px] items-center gap-3 px-4 py-1 text-[11px] font-bold tracking-wider text-[#94A3B8] uppercase md:grid">
                                    <span>PRODUK</span>
                                    <span>PENITIP</span>
                                    <span>DIKIRIM</span>
                                    <span>MASUK</span>
                                    <span className="text-right">AKSI</span>
                                </div>

                                {displayedRows.map((consignment) => {
                                    const isAwaiting =
                                        isAwaitingGoods(consignment);
                                    const isSelected =
                                        isAwaiting &&
                                        selected?.id === consignment.id;
                                    const rem = Math.max(
                                        0,
                                        consignment.requested_quantity -
                                            consignment.received_quantity,
                                    );

                                    if (isAwaiting) {
                                        return (
                                            <button
                                                key={consignment.id}
                                                type="button"
                                                onClick={() =>
                                                    setSelectedId(
                                                        consignment.id,
                                                    )
                                                }
                                                className={cn(
                                                    'flex w-full flex-col gap-2 rounded-[24px] px-4 py-3 text-left transition md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_84px_76px_100px] md:items-center md:gap-3 md:rounded-full md:py-2',
                                                    isSelected
                                                        ? 'bg-[#F5F7FF] ring-[1.5px] ring-brand'
                                                        : 'bg-[#F8FAFC] hover:bg-canvas',
                                                )}
                                            >
                                                <span className="truncate text-[13px] font-bold text-ink">
                                                    {consignment.product_name}
                                                </span>
                                                <span className="truncate text-[13px] font-medium text-subtle">
                                                    {consignment.seller_name}
                                                </span>
                                                <span className="text-[13px] font-bold text-ink tabular-nums">
                                                    {rem} pcs
                                                </span>
                                                <span className="text-[13px] font-medium text-subtle tabular-nums">
                                                    {formatShortTime(
                                                        consignment.created_at,
                                                    )}
                                                </span>
                                                <span className="flex md:justify-end">
                                                    <span
                                                        className={cn(
                                                            'inline-flex h-8 items-center justify-center rounded-full px-3.5 text-xs font-bold',
                                                            isSelected
                                                                ? 'bg-brand text-white'
                                                                : 'bg-ink text-white',
                                                        )}
                                                    >
                                                        {isSelected
                                                            ? 'Memeriksa…'
                                                            : 'Periksa'}
                                                    </span>
                                                </span>
                                            </button>
                                        );
                                    }

                                    return (
                                        <div
                                            key={consignment.id}
                                            className="flex flex-col gap-2 rounded-[24px] bg-[#F8FAFC] px-4 py-3 md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_84px_76px_100px] md:items-center md:gap-3 md:rounded-full md:py-2"
                                        >
                                            <span className="truncate text-[13px] font-bold text-ink">
                                                {consignment.product_name}
                                            </span>
                                            <span className="truncate text-[13px] font-medium text-subtle">
                                                {consignment.seller_name}
                                            </span>
                                            <span className="text-[13px] font-bold text-ink tabular-nums">
                                                {consignment.received_quantity}/
                                                {consignment.requested_quantity}
                                            </span>
                                            <span className="text-[13px] font-medium text-subtle tabular-nums">
                                                {formatShortTime(
                                                    consignment.updated_at ??
                                                        consignment.created_at,
                                                )}
                                            </span>
                                            <span className="flex md:justify-end">
                                                <StatusPill
                                                    consignment={consignment}
                                                />
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </section>

                    {history.length > 0 && (
                        <section className="flex flex-col gap-3 rounded-[32px] bg-white p-6">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="font-heading text-base font-bold text-ink">
                                    Baru diterima
                                </h2>
                                <span className="text-xs font-bold text-brand">
                                    Riwayat terbaru
                                </span>
                            </div>

                            <div className="flex flex-col gap-2">
                                {history.map((item) => (
                                    <div
                                        key={`h-${item.id}`}
                                        className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-[#F8FAFC] px-4 py-2.5 sm:rounded-full"
                                    >
                                        <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ink">
                                            {item.product_name}
                                        </span>
                                        <span className="truncate text-xs font-medium text-subtle">
                                            {item.seller_name}
                                        </span>
                                        <span className="text-xs font-bold text-ink tabular-nums">
                                            {item.received_quantity} /{' '}
                                            {item.requested_quantity}
                                        </span>
                                        <span className="text-xs font-medium text-subtle tabular-nums">
                                            {formatShortTime(
                                                item.updated_at ??
                                                    item.created_at,
                                            )}
                                        </span>
                                        <StatusPill consignment={item} />
                                    </div>
                                ))}
                            </div>
                        </section>
                    )}
                </div>

                {/* Kolom kanan: Panel Check-in */}
                <aside className="flex flex-col gap-5 rounded-[32px] bg-white p-6 xl:sticky xl:top-5">
                    {!selected ? (
                        <div className="flex flex-col items-center justify-center py-12 text-center">
                            <span className="flex size-14 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                                <PackageCheck
                                    className="size-6"
                                    aria-hidden="true"
                                />
                            </span>
                            <h2 className="mt-4 font-heading text-base font-bold text-ink">
                                Tidak ada titipan menunggu
                            </h2>
                            <p className="mt-1 text-xs leading-relaxed font-medium text-subtle">
                                Semua barang titipan yang disetujui sudah
                                diterima dan siap dijual di kasir POS.
                            </p>
                            <Link
                                href="/picket/pos"
                                className="mt-5 inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-bold text-white"
                            >
                                Buka POS
                            </Link>
                        </div>
                    ) : (
                        <Form
                            key={selected.id}
                            id="picket-receive-form"
                            action={`/picket/up-jurusan/consignments/${selected.id}/receive`}
                            method="post"
                            disableWhileProcessing
                            className="flex flex-col gap-5"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <input
                                        type="hidden"
                                        name="quantity"
                                        value={counted}
                                    />

                                    <div className="flex items-center gap-3.5">
                                        {selectedImage ? (
                                            <img
                                                src={selectedImage}
                                                alt={selected.product_name}
                                                className="aspect-[3/4] w-14 shrink-0 rounded-[16px] bg-canvas object-cover"
                                            />
                                        ) : (
                                            <span className="flex aspect-[3/4] w-14 shrink-0 items-center justify-center rounded-[16px] bg-canvas text-subtle">
                                                <Package
                                                    className="size-6"
                                                    aria-hidden="true"
                                                />
                                            </span>
                                        )}
                                        <div className="min-w-0 flex-1">
                                            <h2 className="truncate font-heading text-base font-extrabold text-ink">
                                                {selected.product_name}
                                            </h2>
                                            <p className="mt-0.5 truncate text-xs font-medium text-subtle">
                                                {selected.seller_name} · Titipan
                                                #{selected.id}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="rounded-[24px] bg-canvas p-4">
                                            <p className="text-xs font-semibold text-subtle">
                                                Dikirim penitip
                                            </p>
                                            <p className="mt-1.5 font-heading text-2xl font-extrabold text-ink tabular-nums">
                                                {remaining}
                                            </p>
                                            {selected.received_quantity > 0 && (
                                                <p className="mt-0.5 text-[11px] font-medium text-subtle">
                                                    dari{' '}
                                                    {
                                                        selected.requested_quantity
                                                    }{' '}
                                                    pcs
                                                </p>
                                            )}
                                        </div>

                                        <div className="rounded-[24px] bg-[#F5F7FF] p-4 ring-[1.5px] ring-brand">
                                            <label
                                                htmlFor={`counted-${selected.id}`}
                                                className="block text-xs font-semibold text-brand"
                                            >
                                                Dihitung
                                            </label>
                                            <div className="mt-1.5 flex items-center justify-between gap-2">
                                                <input
                                                    id={`counted-${selected.id}`}
                                                    type="number"
                                                    inputMode="numeric"
                                                    min={1}
                                                    max={remaining}
                                                    value={counted}
                                                    onChange={(event) =>
                                                        setCounted(
                                                            Number(
                                                                event.target
                                                                    .value,
                                                            ) || 1,
                                                        )
                                                    }
                                                    aria-label={`Jumlah diterima ${selected.product_name}`}
                                                    className="w-14 bg-transparent font-heading text-2xl font-extrabold text-ink tabular-nums focus:outline-none"
                                                />
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setCounted(
                                                                counted - 1,
                                                            )
                                                        }
                                                        disabled={counted <= 1}
                                                        aria-label="Kurangi jumlah"
                                                        className="flex size-7 items-center justify-center rounded-full bg-white text-ink transition hover:bg-line disabled:opacity-40"
                                                    >
                                                        <Minus className="size-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setCounted(
                                                                counted + 1,
                                                            )
                                                        }
                                                        disabled={
                                                            counted >= remaining
                                                        }
                                                        aria-label="Tambah jumlah"
                                                        className="flex size-7 items-center justify-center rounded-full bg-white text-ink transition hover:bg-line disabled:opacity-40"
                                                    >
                                                        <Plus className="size-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {errors.quantity && (
                                        <p className="text-xs font-semibold text-danger">
                                            {errors.quantity}
                                        </p>
                                    )}

                                    {shortage > 0 && (
                                        <div className="flex items-center gap-2 rounded-[16px] bg-[#FEF3C7] px-3.5 py-2.5 text-xs font-semibold text-[#92400E]">
                                            <AlertTriangle
                                                className="size-3.5 shrink-0 text-[#B45309]"
                                                aria-hidden="true"
                                            />
                                            <span>
                                                Kurang {shortage} dari jumlah
                                                kirim — sisa tetap menunggu
                                                penerimaan.
                                            </span>
                                        </div>
                                    )}

                                    <dl className="flex flex-col gap-2.5 text-[13px]">
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="font-medium text-subtle">
                                                Harga jual
                                            </dt>
                                            <dd className="font-bold text-ink tabular-nums">
                                                {formatRupiah(unitPrice)} / pcs
                                            </dd>
                                        </div>
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="font-medium text-subtle">
                                                Bagian penjual
                                            </dt>
                                            <dd className="font-bold text-ink tabular-nums">
                                                {formatRupiah(sellerUnitShare)}{' '}
                                                / pcs
                                            </dd>
                                        </div>
                                        <div className="flex items-center justify-between gap-3">
                                            <dt className="font-medium text-subtle">
                                                Komisi UP
                                            </dt>
                                            <dd className="font-bold text-ink tabular-nums">
                                                {commissionRate}%
                                            </dd>
                                        </div>
                                    </dl>

                                    <textarea
                                        name="note"
                                        rows={3}
                                        value={note}
                                        onChange={(event) =>
                                            setNote(event.target.value)
                                        }
                                        placeholder="Tambahkan catatan untuk penitip (opsional)"
                                        className="w-full resize-none rounded-[20px] bg-[#F8FAFC] p-3.5 text-[13px] font-medium text-ink placeholder:text-[#94A3B8] focus:ring-2 focus:ring-brand focus:outline-none"
                                    />

                                    <div className="flex items-center gap-2.5">
                                        <button
                                            type="button"
                                            onClick={handleResetPanel}
                                            disabled={processing}
                                            className="inline-flex h-[46px] shrink-0 items-center justify-center rounded-full bg-canvas px-5 text-sm font-bold text-ink transition hover:bg-line disabled:opacity-50"
                                        >
                                            Reset
                                        </button>
                                        <button
                                            type={
                                                counted < remaining
                                                    ? 'button'
                                                    : 'submit'
                                            }
                                            onClick={
                                                counted < remaining
                                                    ? () => setShortOpen(true)
                                                    : undefined
                                            }
                                            disabled={processing}
                                            className="inline-flex h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-ink px-5 text-sm font-bold text-white transition hover:bg-ink/90 disabled:opacity-50"
                                        >
                                            {processing ? (
                                                <Loader2 className="size-4 animate-spin" />
                                            ) : (
                                                <PackageCheck className="size-4" />
                                            )}
                                            {processing
                                                ? 'Menyimpan...'
                                                : `Terima ${counted} pcs`}
                                        </button>
                                    </div>
                                </>
                            )}
                        </Form>
                    )}
                    {selected && (
                        <ReasonFormDialog
                            key={selected.id}
                            form={returnGoods.form(selected.id)}
                            field="reason"
                            icon={Undo2}
                            submitIcon={Undo2}
                            title="Kembalikan barang?"
                            description={`${selected.product_name} · ${selected.seller_name} · ${remaining} pcs`}
                            reasons={[
                                'Kedaluwarsa atau basi',
                                'Tidak ada label PIRT/halal',
                                'Kemasan rusak',
                            ]}
                            reasonLabel="Kenapa dikembalikan?"
                            messageLabel="Catatan untuk penitip & admin"
                            messagePlaceholder="Contoh: 5 bungkus sudah terbuka"
                            notice="Barang ini tidak akan dijual. Penitip dan admin jurusan mendapat pemberitahuan."
                            submitLabel="Kembalikan"
                            trigger={
                                <button
                                    type="button"
                                    className="mt-2.5 inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#FEE2E2] px-5 text-sm font-bold text-[#B91C1C] transition hover:bg-[#FECACA] focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    <Undo2
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Kembalikan barang
                                </button>
                            }
                        />
                    )}
                    {selected && (
                        <ReceiveShortDialog
                            open={shortOpen}
                            onOpenChange={setShortOpen}
                            productName={selected.product_name}
                            sellerName={selected.seller_name}
                            expected={remaining}
                            counted={counted}
                            onConfirm={(reason) => {
                                flushSync(() =>
                                    setNote(joinReason(reason, note)),
                                );
                                setShortOpen(false);
                                (
                                    document.getElementById(
                                        'picket-receive-form',
                                    ) as HTMLFormElement | null
                                )?.requestSubmit();
                            }}
                        />
                    )}
                </aside>
            </div>
        </WorkspacePage>
    );
}

function StatusPill({ consignment }: { consignment: Consignment }) {
    const code = consignment.status.code;
    const diff = consignment.requested_quantity - consignment.received_quantity;

    if (code === 'rejected' || code === 'cancelled') {
        return (
            <span className="inline-flex items-center rounded-full bg-[#FEE2E2] px-2.5 py-1 text-[11px] font-bold text-[#B91C1C]">
                {consignment.status.label}
            </span>
        );
    }

    if (diff > 0 && consignment.received_quantity > 0) {
        return (
            <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-2.5 py-1 text-[11px] font-bold text-[#92400E]">
                Kurang {diff}
            </span>
        );
    }

    return (
        <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2.5 py-1 text-[11px] font-bold text-[#15803D]">
            {consignment.status.label}
        </span>
    );
}

PicketReceiving.layout = {
    breadcrumbs: [{ title: 'Terima Barang', href: '/picket/receiving' }],
};

/** Approved goods, or the rest of a partly received batch. */
function isAwaitingGoods(consignment: Consignment): boolean {
    return (
        ['approved', 'received'].includes(consignment.status.code) &&
        consignment.received_quantity < consignment.requested_quantity
    );
}

const SHORT_REASONS = [
    'Barang dari penitip kurang',
    'Ada yang rusak atau basi',
    OTHER_REASON,
];

/** SmeCart "Picket Goods Receipt · Receive Short". */
function ReceiveShortDialog({
    open,
    onOpenChange,
    productName,
    sellerName,
    expected,
    counted,
    onConfirm,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    productName: string;
    sellerName: string;
    expected: number;
    counted: number;
    onConfirm: (reason: string) => void;
}) {
    const [reason, setReason] = useState(SHORT_REASONS[0]);
    const missing = expected - counted;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <ModalHead icon={PackageCheck} tone="warning">
                    <DialogTitle>
                        Terima {counted} dari {expected} pcs?
                    </DialogTitle>
                    <DialogDescription>
                        {productName} · {sellerName} · titipan
                    </DialogDescription>
                </ModalHead>
                <dl className="grid grid-cols-3 gap-2">
                    {[
                        { label: 'Diminta', value: expected },
                        { label: 'Dihitung', value: counted },
                        { label: 'Kurang', value: missing, warn: true },
                    ].map((tile) => (
                        <div
                            key={tile.label}
                            className={cn(
                                'flex flex-col gap-0.5 rounded-[18px] px-3.5 py-3',
                                tile.warn ? 'bg-[#FEF3C7]' : 'bg-canvas',
                            )}
                        >
                            <dt
                                className={cn(
                                    'text-[11px] font-semibold',
                                    tile.warn
                                        ? 'text-[#92400E]'
                                        : 'text-subtle',
                                )}
                            >
                                {tile.label}
                            </dt>
                            <dd
                                className={cn(
                                    'text-lg font-extrabold tabular-nums',
                                    tile.warn ? 'text-[#92400E]' : 'text-ink',
                                )}
                            >
                                {tile.value} pcs
                            </dd>
                        </div>
                    ))}
                </dl>
                <ModalReason
                    name="receive-short-reason"
                    label="Kenapa kurang?"
                    reasons={SHORT_REASONS}
                    reason={reason}
                    onReason={setReason}
                />
                <ModalNotice icon={Info}>
                    Alasan ditambahkan ke catatan untuk penitip. Sisa {missing}{' '}
                    pcs tetap menunggu diterima.
                </ModalNotice>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() =>
                            onConfirm(reason === OTHER_REASON ? '' : reason)
                        }
                    >
                        <PackageCheck className="size-4" aria-hidden />
                        Terima {counted} pcs
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
