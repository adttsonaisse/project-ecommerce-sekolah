import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowDownLeft,
    ArrowUpRight,
    Boxes,
    Info,
    Minus,
    PackagePlus,
    PackageX,
    Plus,
    Search,
    ShoppingBag,
    SlidersHorizontal,
    Truck,
    Wallet,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { ReceiveStockDrawer } from '@/components/seller/receive-stock-drawer';
import type { Receivable } from '@/components/seller/receive-stock-drawer';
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
    ModalChoice,
    ModalChoices,
    ModalField,
    ModalHead,
    ModalNotice,
} from '@/components/ui/modal-kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
} from '@/components/workspace';
import { cn } from '@/lib/utils';
import {
    index as inventoryIndex,
    update as inventoryUpdate,
} from '@/routes/seller/inventory';
import { update as inventoryVariantUpdate } from '@/routes/seller/inventory/variants';
import { create as sellerProductsCreate } from '@/routes/seller/products';

type ProductStatus = 'draft' | 'pending' | 'approved' | 'rejected';
type StockFilter = '' | 'low' | 'out';

type InventoryProduct = {
    id: number;
    name: string;
    slug: string;
    image: string | null;
    status: { code: ProductStatus; label: string };
    stock: number;
    category: { id: number; name: string; slug: string };
    is_low_stock: boolean;
    is_out_of_stock: boolean;
    is_consigned: boolean;
    price: number;
    sold_per_day: number;
    variant_label: string | null;
    variants: InventoryVariant[];
};

type InventoryVariant = {
    id: number;
    name: string;
    sku: string | null;
    stock: number;
    is_low_stock: boolean;
    is_out_of_stock: boolean;
};

type RestockItem = {
    id: number;
    name: string;
    stock: number;
    suggested: number;
    variant_name: string | null;
    variant_label: string | null;
    variants: InventoryVariant[];
};

type Movement = {
    id: string;
    label: string;
    time: string;
    quantity: number;
    photo?: string | null;
};

type InventoryProps = {
    products: {
        data: InventoryProduct[];
        current_page: number;
        last_page: number;
        from: number | null;
        to: number | null;
        total: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    summary: {
        total: number;
        low_stock: number;
        out_of_stock: number;
        stock_value: number;
        sold_today: number;
        threshold: number;
    };
    restock: RestockItem[];
    movements: Movement[];
    receiving?: { products: Receivable[]; suppliers: string[] };
    filters: { q: string; stock: string };
};

const TONE = {
    out: '#DC2626',
    low: '#D97706',
    ok: '#4F46E5',
} as const;

function shortRupiah(value: number): string {
    if (value >= 1_000_000) {
        return `Rp ${(value / 1_000_000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} jt`;
    }

    if (value >= 1_000) {
        return `Rp ${(value / 1_000).toLocaleString('id-ID', { maximumFractionDigits: 1 })} rb`;
    }

    return `Rp ${value.toLocaleString('id-ID')}`;
}

function toneOf(product: InventoryProduct): keyof typeof TONE {
    if (product.is_out_of_stock) {
        return 'out';
    }

    return product.is_low_stock ? 'low' : 'ok';
}

function runsOut(product: InventoryProduct): string {
    if (product.is_out_of_stock) {
        return 'Habis';
    }

    if (product.sold_per_day <= 0) {
        return '—';
    }

    const days = Math.floor(product.stock / product.sold_per_day);

    if (days < 1) {
        return 'Hari ini';
    }

    if (days === 1) {
        return 'Besok';
    }

    return days > 30 ? '> 30 hari' : `${days} hari`;
}

export default function SellerInventoryIndex({
    products,
    summary,
    restock,
    movements,
    receiving,
    filters,
}: InventoryProps) {
    const { flash } = usePage().props as {
        flash: { success?: string; error?: string };
    };
    const [q, setQ] = useState(filters.q ?? '');
    const [searchOpen, setSearchOpen] = useState(Boolean(filters.q));
    const searchRef = useRef<HTMLInputElement>(null);
    const [selected, setSelected] = useState<InventoryProduct | null>(null);
    const [variantId, setVariantId] = useState<number | null>(null);
    const [stock, setStock] = useState('0');
    const [stockError, setStockError] = useState<string>();
    const currentStock =
        (variantId === null
            ? selected?.stock
            : selected?.variants.find((variant) => variant.id === variantId)
                  ?.stock) ?? 0;
    const [processing, setProcessing] = useState(false);
    const [isFiltering, setIsFiltering] = useState(false);
    const [receivingOpen, setReceivingOpen] = useState(false);

    const openReceiving = () => {
        setReceivingOpen(true);
        router.reload({ only: ['receiving'] });
    };
    const stockFilter = (filters.stock ?? '') as StockFilter;

    useEffect(() => {
        if (searchOpen) {
            searchRef.current?.focus();
        }
    }, [searchOpen]);

    const visit = (next: { q?: string; stock?: StockFilter }) => {
        const params = { q, stock: stockFilter, ...next };
        setIsFiltering(true);
        router.get(
            inventoryIndex(),
            Object.fromEntries(
                Object.entries(params).filter(([, value]) => value),
            ),
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onFinish: () => setIsFiltering(false),
            },
        );
    };

    const openStockEditor = (product: {
        id: number;
        name: string;
        stock: number;
        variant_label?: string | null;
        variants?: InventoryVariant[];
    }) => {
        const match = products.data.find((item) => item.id === product.id);

        setSelected(
            match ?? {
                ...product,
                slug: '',
                image: null,
                status: { code: 'approved', label: '' },
                category: { id: 0, name: '', slug: '' },
                is_low_stock: product.stock > 0,
                is_out_of_stock: product.stock === 0,
                is_consigned: false,
                price: 0,
                sold_per_day: 0,
                variant_label: product.variant_label ?? null,
                variants: product.variants ?? [],
            },
        );
        // Variant products are restocked one variant at a time, starting
        // with the variant that runs out first.
        const firstVariant = (match?.variants ?? product.variants ?? [])
            .slice()
            .sort((a, b) => a.stock - b.stock)[0];
        setVariantId(firstVariant?.id ?? null);
        setStock(String(firstVariant?.stock ?? product.stock));
        setStockError(undefined);
    };

    const chooseVariant = (variant: InventoryVariant) => {
        setVariantId(variant.id);
        setStock(String(variant.stock));
        setStockError(undefined);
    };

    const updateStock = (event: React.FormEvent) => {
        event.preventDefault();

        if (!selected) {
            return;
        }

        router.patch(
            variantId === null
                ? inventoryUpdate(selected.id)
                : inventoryVariantUpdate([selected.id, variantId]),
            { stock },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => setSelected(null),
                onError: (errors) =>
                    setStockError((errors as Record<string, string>).stock),
            },
        );
    };

    const isEmpty = !isFiltering && products.data.length === 0;
    const restockTotal = restock.reduce((sum, item) => sum + item.suggested, 0);

    return (
        <WorkspacePage className="space-y-[18px]">
            <Head title="Inventori" />

            <WorkspaceHeader
                title="Inventori"
                description={`${summary.total} produk dilacak · ${summary.low_stock + summary.out_of_stock} perlu perhatian sebelum jam istirahat`}
                actions={
                    <>
                        {searchOpen ? (
                            <form
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    visit({ q });
                                }}
                                className="relative"
                            >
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
                                    placeholder="Cari produk…"
                                    aria-label="Cari produk"
                                    className="h-11 w-60 rounded-full border border-transparent bg-white pr-10 pl-11 text-[13px] font-semibold text-ink outline-none placeholder:font-medium placeholder:text-[#94A3B8] focus-visible:border-brand"
                                />
                                <button
                                    type="button"
                                    aria-label="Tutup pencarian"
                                    onClick={() => {
                                        setSearchOpen(false);

                                        if (filters.q) {
                                            setQ('');
                                            visit({ q: '' });
                                        }
                                    }}
                                    className="absolute top-1/2 right-3 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-subtle hover:bg-canvas hover:text-ink"
                                >
                                    <X
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                </button>
                            </form>
                        ) : (
                            <button
                                type="button"
                                onClick={() => setSearchOpen(true)}
                                className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                            >
                                <Search className="size-4" aria-hidden="true" />
                                Cari produk
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={openReceiving}
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <PackagePlus
                                className="size-4"
                                aria-hidden="true"
                            />
                            Terima stok
                        </button>
                        <Link
                            href={sellerProductsCreate()}
                            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-[18px] text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <Plus className="size-4" aria-hidden="true" />
                            Tambah produk
                        </Link>
                    </>
                }
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />
            <ReceiveStockDrawer
                open={receivingOpen}
                onOpenChange={setReceivingOpen}
                data={receiving}
            />

            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <KpiCapsule
                    icon={Wallet}
                    label="Nilai stok"
                    value={shortRupiah(summary.stock_value)}
                />
                <KpiCapsule
                    icon={AlertTriangle}
                    label="Stok menipis"
                    value={`${summary.low_stock} produk`}
                    active={stockFilter === 'low'}
                    onClick={() =>
                        visit({ stock: stockFilter === 'low' ? '' : 'low' })
                    }
                    className="bg-[#FEF3C7]"
                    iconClassName="text-[#B45309]"
                />
                <KpiCapsule
                    icon={PackageX}
                    label="Stok habis"
                    value={`${summary.out_of_stock} produk`}
                    active={stockFilter === 'out'}
                    onClick={() =>
                        visit({ stock: stockFilter === 'out' ? '' : 'out' })
                    }
                    className="bg-[#FEE2E2]"
                    iconClassName="text-[#B91C1C]"
                />
                <KpiCapsule
                    icon={ShoppingBag}
                    label="Terjual hari ini"
                    value={`${summary.sold_today} pcs`}
                />
            </div>

            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
                <section
                    className="min-w-0 rounded-[32px] bg-white p-4"
                    aria-label="Daftar stok"
                >
                    <div className="hidden items-center gap-4 px-4 pb-2 text-[11px] font-bold tracking-[0.5px] text-subtle uppercase md:flex">
                        <span className="min-w-0 flex-1">Produk</span>
                        <span className="w-[200px]">Level stok</span>
                        <span className="w-[76px]">Laku/hari</span>
                        <span className="w-[90px]">Habis dalam</span>
                        <span className="w-24" aria-hidden="true" />
                    </div>

                    <div className="space-y-2">
                        {isFiltering ? (
                            Array.from({ length: 5 }).map((_, idx) => (
                                <Skeleton
                                    key={`skeleton-${idx}`}
                                    className="h-16 w-full rounded-full"
                                />
                            ))
                        ) : isEmpty ? (
                            <WorkspaceEmptyState
                                icon={<Boxes className="size-5" />}
                                title="Tidak ada produk"
                                description="Tidak ada produk yang sesuai filter. Ubah kata kunci atau tambah produk baru."
                                action={{
                                    label: 'Tambah Produk',
                                    href: sellerProductsCreate().url,
                                }}
                                secondaryAction={{
                                    label: 'Reset Filter',
                                    href: inventoryIndex().url,
                                }}
                            />
                        ) : (
                            products.data.map((product) => (
                                <StockRow
                                    key={product.id}
                                    product={product}
                                    threshold={summary.threshold}
                                    onEdit={() => openStockEditor(product)}
                                />
                            ))
                        )}
                    </div>

                    {products.last_page > 1 && (
                        <div className="pt-3">
                            <WorkspacePagination
                                prevUrl={products.prev_page_url}
                                nextUrl={products.next_page_url}
                                currentPage={products.current_page}
                                lastPage={products.last_page}
                                from={products.from}
                                to={products.to}
                                total={products.total}
                                itemLabel="produk"
                            />
                        </div>
                    )}
                </section>

                <aside className="grid gap-5 md:grid-cols-2 xl:grid-cols-1">
                    <section className="rounded-[32px] bg-ink p-[22px] text-white">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2 className="text-base font-extrabold">
                                    Perlu restock
                                </h2>
                                <p className="mt-0.5 text-xs font-medium text-white/60">
                                    Saran jumlah untuk sepekan ke depan
                                </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">
                                {restockTotal} pcs
                            </span>
                        </div>

                        <div className="mt-4 space-y-2">
                            {restock.length === 0 ? (
                                <p className="rounded-full bg-[#1E293B] px-4 py-3 text-xs font-semibold text-white/70">
                                    Semua stok aman. Tidak ada yang perlu diisi
                                    ulang.
                                </p>
                            ) : (
                                restock.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center gap-3 rounded-full bg-[#1E293B] py-2.5 pr-2.5 pl-4"
                                    >
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-[13px] font-bold">
                                                {item.name}
                                                {item.variant_name &&
                                                    ` · ${item.variant_name}`}
                                            </p>
                                            <p className="text-[11px] font-medium text-white/60">
                                                Sisa {item.stock} · tambah{' '}
                                                {item.suggested}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                openStockEditor(item)
                                            }
                                            aria-label={`Restock ${item.name}`}
                                            className="inline-flex h-8 shrink-0 items-center rounded-full bg-white/15 px-3 text-[11px] font-bold transition-colors hover:bg-white/25 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                                        >
                                            +{item.suggested}
                                        </button>
                                    </div>
                                ))
                            )}
                        </div>

                        {restock.length > 0 && (
                            <button
                                type="button"
                                onClick={() => visit({ stock: 'low' })}
                                className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-brand text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                            >
                                <Truck className="size-4" aria-hidden="true" />
                                Lihat stok menipis
                            </button>
                        )}
                    </section>

                    <section className="rounded-[32px] bg-white p-[22px]">
                        <h2 className="text-base font-extrabold text-ink">
                            Pergerakan stok · hari ini
                        </h2>
                        <div className="mt-4 space-y-3.5">
                            {movements.length === 0 ? (
                                <p className="text-xs font-medium text-subtle">
                                    Belum ada pergerakan stok hari ini.
                                </p>
                            ) : (
                                movements.map((movement) => {
                                    const incoming = movement.quantity > 0;
                                    const Icon = incoming
                                        ? ArrowDownLeft
                                        : ArrowUpRight;

                                    return (
                                        <div
                                            key={movement.id}
                                            className="flex items-center gap-3"
                                        >
                                            <span
                                                className={cn(
                                                    'flex size-7 shrink-0 items-center justify-center rounded-full',
                                                    incoming
                                                        ? 'bg-brand-soft text-[#4338CA]'
                                                        : 'bg-[#FEE2E2] text-[#B91C1C]',
                                                )}
                                            >
                                                <Icon
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate text-xs font-semibold text-ink">
                                                    {movement.label}
                                                </p>
                                                <p className="text-[11px] font-medium text-subtle">
                                                    {movement.time}
                                                    {movement.photo && (
                                                        <>
                                                            {' · '}
                                                            <a
                                                                href={
                                                                    movement.photo
                                                                }
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="font-bold text-brand hover:underline"
                                                            >
                                                                Lihat nota
                                                            </a>
                                                        </>
                                                    )}
                                                </p>
                                            </div>
                                            <span
                                                className={cn(
                                                    'text-[13px] font-extrabold tabular-nums',
                                                    incoming
                                                        ? 'text-[#4338CA]'
                                                        : 'text-[#B91C1C]',
                                                )}
                                            >
                                                {incoming ? '+' : '−'}
                                                {Math.abs(movement.quantity)}
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </section>
                </aside>
            </div>

            <Dialog
                open={Boolean(selected)}
                onOpenChange={(open) =>
                    !open && !processing && setSelected(null)
                }
            >
                <DialogContent
                    showCloseButton={!processing}
                    aria-describedby="stock-dialog-desc"
                >
                    <ModalHead icon={SlidersHorizontal}>
                        <DialogTitle>Sesuaikan stok</DialogTitle>
                        <DialogDescription id="stock-dialog-desc">
                            {selected?.name} · {currentStock} stok
                        </DialogDescription>
                    </ModalHead>
                    <form onSubmit={updateStock} className="contents">
                        {selected && selected.variants.length > 0 && (
                            <ModalChoices
                                label={selected.variant_label ?? 'Varian'}
                                columns={selected.variants.length > 2 ? 3 : 2}
                            >
                                {selected.variants.map((variant) => (
                                    <ModalChoice
                                        key={variant.id}
                                        name="stock-variant"
                                        value={String(variant.id)}
                                        checked={variant.id === variantId}
                                        onChange={() => chooseVariant(variant)}
                                        title={variant.name}
                                        description={
                                            <span
                                                className={cn(
                                                    variant.is_out_of_stock
                                                        ? 'text-[#B91C1C]'
                                                        : variant.is_low_stock
                                                          ? 'text-[#B45309]'
                                                          : undefined,
                                                )}
                                            >
                                                {variant.stock} stok
                                            </span>
                                        }
                                    />
                                ))}
                            </ModalChoices>
                        )}
                        <ModalField label="Jumlah stok baru" htmlFor="stock">
                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-1 rounded-full border border-line p-1">
                                    <button
                                        type="button"
                                        aria-label="Kurangi stok"
                                        disabled={Number(stock) <= 0}
                                        onClick={() =>
                                            setStock(
                                                String(
                                                    Math.max(
                                                        0,
                                                        Number(stock || 0) - 1,
                                                    ),
                                                ),
                                            )
                                        }
                                        className="grid size-[30px] place-items-center rounded-full bg-canvas text-ink transition-colors hover:bg-line disabled:opacity-40"
                                    >
                                        <Minus
                                            className="size-3.5"
                                            aria-hidden
                                        />
                                    </button>
                                    <input
                                        id="stock"
                                        type="number"
                                        inputMode="numeric"
                                        min={0}
                                        max={100000}
                                        required
                                        value={stock}
                                        onChange={(event) =>
                                            setStock(event.target.value)
                                        }
                                        aria-invalid={Boolean(stockError)}
                                        aria-describedby={
                                            stockError
                                                ? 'stock-error'
                                                : undefined
                                        }
                                        className="w-14 [appearance:textfield] bg-transparent text-center text-sm font-extrabold text-ink tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none"
                                    />
                                    <button
                                        type="button"
                                        aria-label="Tambah stok"
                                        onClick={() =>
                                            setStock(
                                                String(
                                                    Math.min(
                                                        100000,
                                                        Number(stock || 0) + 1,
                                                    ),
                                                ),
                                            )
                                        }
                                        className="grid size-[30px] place-items-center rounded-full bg-canvas text-ink transition-colors hover:bg-line"
                                    >
                                        <Plus
                                            className="size-3.5"
                                            aria-hidden
                                        />
                                    </button>
                                </div>
                                <span className="min-w-0 flex-1 text-[13px] font-bold text-brand tabular-nums">
                                    {currentStock} → {Number(stock || 0)} stok
                                </span>
                            </div>
                            <InputError message={stockError} id="stock-error" />
                        </ModalField>
                        <ModalNotice tone="info" icon={Info}>
                            Status moderasi produk tidak berubah saat stok
                            disesuaikan.
                        </ModalNotice>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={processing}
                                >
                                    Batal
                                </Button>
                            </DialogClose>
                            <Button
                                type="submit"
                                variant="secondary"
                                disabled={processing}
                                aria-busy={processing}
                            >
                                {processing && (
                                    <Spinner
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                                {processing
                                    ? 'Menyimpan...'
                                    : 'Simpan penyesuaian'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </WorkspacePage>
    );
}

function KpiCapsule({
    icon: Icon,
    label,
    value,
    className,
    iconClassName,
    active,
    onClick,
}: {
    icon: typeof Wallet;
    label: string;
    value: string;
    className?: string;
    iconClassName?: string;
    active?: boolean;
    onClick?: () => void;
}) {
    const Tag = onClick ? 'button' : 'div';

    return (
        <Tag
            {...(onClick
                ? {
                      type: 'button' as const,
                      onClick,
                      'aria-pressed': active,
                      title: active
                          ? 'Tampilkan semua stok'
                          : `Saring: ${label}`,
                  }
                : {})}
            className={cn(
                'flex min-w-0 items-center gap-2.5 rounded-full bg-white py-2.5 pr-4 pl-2.5 text-left sm:gap-3 sm:py-3.5 sm:pr-[22px] sm:pl-3.5',
                onClick &&
                    'transition-shadow hover:ring-2 hover:ring-ink/10 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                active && 'ring-2 ring-ink',
                className,
            )}
        >
            <span
                className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-full text-ink',
                    className ? 'bg-white' : 'bg-canvas',
                    iconClassName,
                )}
            >
                <Icon className="size-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
                <p className="text-xs font-semibold text-subtle">{label}</p>
                <p className="truncate text-[15px] font-extrabold text-ink tabular-nums sm:text-lg">
                    {value}
                </p>
            </div>
        </Tag>
    );
}

function StockRow({
    product,
    threshold,
    onEdit,
}: {
    product: InventoryProduct;
    threshold: number;
    onEdit: () => void;
}) {
    const tone = toneOf(product);
    const scale = Math.max(
        product.stock,
        threshold * 4,
        Math.ceil(product.sold_per_day * 7),
        1,
    );
    const fill = Math.min(100, (product.stock / scale) * 100);
    const mark = Math.min(100, (threshold / scale) * 100);
    const needsRestock = tone !== 'ok';

    return (
        <div className="flex flex-col gap-3 rounded-[28px] bg-[#F8FAFC] py-2.5 pr-2.5 pl-4 md:flex-row md:items-center md:gap-4 md:rounded-full">
            <div className="min-w-0 md:flex-1">
                <p className="truncate text-[13px] font-bold text-ink">
                    {product.name}
                </p>
                <p className="truncate text-[11px] font-medium text-subtle">
                    {product.category.name}
                    {product.is_consigned && ' · Titipan UP Jurusan'}
                    {product.status.code !== 'approved' &&
                        ` · ${product.status.label}`}
                </p>
                {product.variants.length > 0 && (
                    <ul
                        aria-label={`Stok per ${(product.variant_label ?? 'varian').toLowerCase()}`}
                        className="mt-1.5 flex flex-wrap gap-1"
                    >
                        {product.variants.map((variant) => (
                            <li
                                key={variant.id}
                                className={cn(
                                    'rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                                    variant.is_out_of_stock
                                        ? 'text-danger'
                                        : variant.is_low_stock
                                          ? 'text-[#B45309]'
                                          : 'text-subtle',
                                )}
                            >
                                <span className="font-bold text-ink">
                                    {variant.name}
                                </span>{' '}
                                · {variant.stock}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <div className="md:w-[200px]">
                <div
                    className="relative h-2.5 rounded-full bg-line"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={scale}
                    aria-valuenow={product.stock}
                    aria-label={`Level stok ${product.name}`}
                >
                    <div
                        className="h-full rounded-full"
                        style={{
                            width: `${fill}%`,
                            backgroundColor: TONE[tone],
                        }}
                    />
                    <span
                        className="absolute -top-1 h-[18px] w-0.5 rounded-full bg-ink"
                        style={{ left: `${mark}%` }}
                        aria-hidden="true"
                    />
                </div>
                <p className="mt-1.5 text-[11px] font-medium text-subtle tabular-nums">
                    {product.stock} / {scale} · batas {threshold}
                </p>
            </div>

            <div className="flex items-center justify-between gap-4 md:contents">
                <p className="text-[13px] font-bold text-ink tabular-nums md:w-[76px]">
                    <span className="block text-[11px] font-medium text-subtle md:hidden">
                        Laku/hari{' '}
                    </span>
                    {product.sold_per_day.toLocaleString('id-ID')}
                </p>
                <p
                    className="text-xs font-bold md:w-[90px]"
                    style={{ color: tone === 'ok' ? '#0F172A' : TONE[tone] }}
                >
                    <span className="block text-[11px] font-medium text-subtle md:hidden">
                        Habis dalam{' '}
                    </span>
                    {runsOut(product)}
                </p>
                {product.is_consigned ? (
                    <span className="inline-flex h-9 w-24 items-center justify-center rounded-full bg-white text-xs font-bold text-subtle">
                        Titipan
                    </span>
                ) : (
                    <button
                        type="button"
                        onClick={onEdit}
                        aria-label={`Edit stok ${product.name}`}
                        className={cn(
                            'inline-flex h-9 w-24 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                            needsRestock
                                ? 'bg-ink text-white'
                                : 'bg-white text-ink',
                        )}
                    >
                        {needsRestock ? 'Restock' : 'Atur'}
                    </button>
                )}
            </div>
        </div>
    );
}

SellerInventoryIndex.layout = {
    breadcrumbs: [{ title: 'Inventori', href: inventoryIndex() }],
};
