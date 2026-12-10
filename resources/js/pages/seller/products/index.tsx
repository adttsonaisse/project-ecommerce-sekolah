import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Info,
    ChevronDown,
    Download,
    ImageOff,
    MoreHorizontal,
    Package,
    Pencil,
    Plus,
    Search,
    SlidersHorizontal,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ImportDialog } from '@/components/import-dialog';
import { VariantStockChips } from '@/components/product/variant-stock-chips';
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
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ModalHead, ModalNotice } from '@/components/ui/modal-kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
} from '@/components/workspace';
import { productImageUrl } from '@/lib/product-image';
import { cn } from '@/lib/utils';
import {
    create as sellerProductsCreate,
    destroy as sellerProductsDestroy,
    edit as sellerProductsEdit,
    exportMethod as sellerProductsExport,
    index as sellerProductsIndex,
} from '@/routes/seller/products';
import {
    index as sellerProductsImport,
    preview as previewImport,
    store as storeImport,
    template as importTemplate,
} from '@/routes/seller/products/import';

type ProductStatus = 'draft' | 'pending' | 'approved' | 'rejected';
type SortKey = 'newest' | 'best' | 'price_asc' | 'price_desc' | 'stock_asc';

type SellerProduct = {
    id: number;
    name: string;
    slug: string;
    image: string | null;
    is_consigned: boolean;
    sold: number;
    category: { id: number; name: string; slug: string };
    price: number;
    stock: number;
    is_pre_order: boolean;
    fulfillment_type: { code: 'ready_stock' | 'pre_order'; label: string };
    pre_order_estimate_days: number | null;
    pre_order_deadline: string | null;
    pre_order_min_quantity: number | null;
    variant_label: string | null;
    variants: { id: number; name: string; price: number; stock: number }[];
    status: { code: ProductStatus; label: string };
};

type Paginator<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    links: { url: string | null; label: string; active: boolean }[];
    from: number | null;
    to: number | null;
    total: number;
};

type Filters = {
    q: string;
    status: string;
    category_id: string | number;
    stock: string;
    sort: SortKey;
};

type SellerProductsIndexProps = {
    products: Paginator<SellerProduct>;
    categories: { id: number; name: string; slug: string }[];
    categoryCounts: Record<string, number>;
    statusCounts: Record<ProductStatus, number>;
    filters: Filters;
};

const LOW_STOCK_THRESHOLD = 5;

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
    { value: 'newest', label: 'Terbaru' },
    { value: 'best', label: 'Terlaris' },
    { value: 'price_asc', label: 'Harga terendah' },
    { value: 'price_desc', label: 'Harga tertinggi' },
    { value: 'stock_asc', label: 'Stok paling sedikit' },
];

const STATUS_OPTIONS: { value: string; label: string }[] = [
    { value: '', label: 'Semua status' },
    { value: 'approved', label: 'Tayang' },
    { value: 'pending', label: 'Menunggu tinjauan' },
    { value: 'draft', label: 'Draf' },
    { value: 'rejected', label: 'Ditolak' },
];

const STOCK_OPTIONS: { value: string; label: string }[] = [
    { value: '', label: 'Semua stok' },
    { value: 'low', label: 'Stok menipis' },
    { value: 'out', label: 'Stok habis' },
];

const formatRupiah = (value: number) =>
    `Rp ${new Intl.NumberFormat('id-ID').format(value)}`;

type Tag = { label: string; className: string };

const productTag = (product: SellerProduct): Tag => {
    switch (product.status.code) {
        case 'draft':
            return { label: 'Draf', className: 'bg-line text-[#475569]' };
        case 'pending':
            return {
                label: 'Ditinjau',
                className: 'bg-[#FEF3C7] text-[#B45309]',
            };
        case 'rejected':
            return {
                label: 'Ditolak',
                className: 'bg-[#FEE2E2] text-[#B91C1C]',
            };
    }

    if (product.is_pre_order) {
        return {
            label: 'Pre-order',
            className: 'bg-brand-soft text-[#4338CA]',
        };
    }

    if (product.stock === 0) {
        return { label: 'Habis', className: 'bg-[#FEE2E2] text-[#B91C1C]' };
    }

    if (product.stock <= LOW_STOCK_THRESHOLD) {
        return {
            label: 'Stok menipis',
            className: 'bg-[#FEF3C7] text-[#B45309]',
        };
    }

    return { label: 'Tayang', className: 'bg-brand-soft text-[#4338CA]' };
};

const stockLabel = (product: SellerProduct) => {
    if (product.status.code === 'draft') {
        return '—';
    }

    if (product.is_pre_order) {
        return `PO ${product.pre_order_estimate_days ?? '-'} hari`;
    }

    if (product.is_consigned) {
        return `Titipan · ${product.stock}`;
    }

    return product.stock <= LOW_STOCK_THRESHOLD
        ? `${product.stock} sisa`
        : `${product.stock} pcs`;
};

export default function SellerProductsIndex({
    products,
    categories,
    categoryCounts,
    statusCounts,
    filters,
}: SellerProductsIndexProps) {
    const { flash } = usePage().props as {
        flash: { success?: string; error?: string };
    };
    const [q, setQ] = useState(filters.q);
    const [searchOpen, setSearchOpen] = useState(Boolean(filters.q));
    const [isFiltering, setIsFiltering] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [selected, setSelected] = useState<SellerProduct | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string>();
    const searchRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (searchOpen) {
            searchRef.current?.focus();
        }
    }, [searchOpen]);

    const current: Filters = { ...filters, q };

    const visit = (next: Partial<Filters>) => {
        const merged = { ...current, ...next };
        setIsFiltering(true);
        router.get(
            sellerProductsIndex(),
            Object.fromEntries(
                Object.entries({
                    q: merged.q.trim(),
                    status: merged.status,
                    category_id: merged.category_id,
                    stock: merged.stock,
                    sort: merged.sort === 'newest' ? '' : merged.sort,
                }).filter(([, value]) => Boolean(value)),
            ),
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onFinish: () => setIsFiltering(false),
            },
        );
    };

    const deleteProduct = () => {
        if (!selected) {
            return;
        }

        router.delete(sellerProductsDestroy(selected.id), {
            preserveScroll: true,
            onStart: () => {
                setDeleting(true);
                setDeleteError(undefined);
            },
            onFinish: () => setDeleting(false),
            onSuccess: () => setSelected(null),
            onError: (errors) =>
                setDeleteError(
                    (errors as Record<string, string>).product ??
                        'Gagal menghapus produk.',
                ),
        });
    };

    const exportUrl = sellerProductsExport.url({
        query: Object.fromEntries(
            Object.entries({
                q: q.trim(),
                status: filters.status,
                category_id: filters.category_id,
                stock: filters.stock,
            }).filter(([, value]) => Boolean(value)),
        ),
    });

    const total = Object.values(statusCounts).reduce(
        (sum, value) => sum + value,
        0,
    );
    const ownCategories = categories.filter(
        (category) => (categoryCounts[String(category.id)] ?? 0) > 0,
    );
    const activeCategory = String(filters.category_id || '');
    const sortLabel =
        SORT_OPTIONS.find((option) => option.value === filters.sort)?.label ??
        'Terbaru';
    const extraFilters = [
        STATUS_OPTIONS.find((o) => o.value && o.value === filters.status)
            ?.label,
        STOCK_OPTIONS.find((o) => o.value && o.value === filters.stock)?.label,
    ].filter(Boolean) as string[];
    const hasQuery =
        Boolean(filters.q) || Boolean(filters.status) || Boolean(filters.stock);

    return (
        <WorkspacePage className="space-y-[18px]">
            <Head title="Produk Seller" />

            <WorkspaceHeader
                title="Produk"
                description={`${total} produk di toko · ${statusCounts.approved} tayang, ${statusCounts.draft} draf, ${statusCounts.pending} ditinjau`}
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
                            <HeaderPill
                                onClick={() => setSearchOpen(true)}
                                icon={Search}
                            >
                                Cari produk
                            </HeaderPill>
                        )}
                        <HeaderPill
                            onClick={() => setImportOpen(true)}
                            icon={Upload}
                        >
                            Import Excel
                        </HeaderPill>
                        <a
                            href={exportUrl}
                            download
                            aria-label="Export Excel"
                            title="Export Excel"
                            className="inline-flex size-11 items-center justify-center rounded-full bg-white text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            <Download className="size-4" aria-hidden="true" />
                        </a>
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
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                title="Import produk"
                description="Tambah banyak produk sekaligus dari file Excel atau CSV"
                unit="Produk"
                nameLabel="Produk"
                previewUrl={previewImport().url}
                submitUrl={storeImport().url}
                templateUrl={() => importTemplate().url}
                columns={() => 'nama_produk, kategori, harga, stok, deskripsi'}
                notice={
                    <>
                        Produk masuk sebagai draft. Setelah fotonya dilengkapi
                        di{' '}
                        <Link
                            href={sellerProductsImport()}
                            className="underline"
                        >
                            halaman import
                        </Link>
                        , produk dimoderasi dulu sebelum tampil ke pembeli.
                    </>
                }
            />

            <div className="flex flex-wrap items-center gap-2">
                <CategoryPill
                    active={!activeCategory}
                    count={total}
                    onClick={() => visit({ category_id: '' })}
                >
                    Semua
                </CategoryPill>
                {ownCategories.map((category) => (
                    <CategoryPill
                        key={category.id}
                        active={activeCategory === String(category.id)}
                        count={categoryCounts[String(category.id)] ?? 0}
                        onClick={() => visit({ category_id: category.id })}
                    >
                        {category.name}
                    </CategoryPill>
                ))}

                <div className="hidden flex-1 sm:block" />

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            className={cn(
                                'inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                                extraFilters.length > 0
                                    ? 'bg-brand-soft text-brand'
                                    : 'bg-white text-ink hover:bg-white/70',
                            )}
                        >
                            <SlidersHorizontal
                                className="size-3.5"
                                aria-hidden="true"
                            />
                            {extraFilters.length > 0
                                ? extraFilters.join(' · ')
                                : 'Filter'}
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                        <DropdownMenuLabel>Status</DropdownMenuLabel>
                        {STATUS_OPTIONS.map((option) => (
                            <DropdownMenuItem
                                key={`status-${option.value}`}
                                onSelect={() => visit({ status: option.value })}
                                className={cn(
                                    filters.status === option.value &&
                                        'font-bold text-brand',
                                )}
                            >
                                {option.label}
                            </DropdownMenuItem>
                        ))}
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel>Stok</DropdownMenuLabel>
                        {STOCK_OPTIONS.map((option) => (
                            <DropdownMenuItem
                                key={`stock-${option.value}`}
                                onSelect={() => visit({ stock: option.value })}
                                className={cn(
                                    filters.stock === option.value &&
                                        'font-bold text-brand',
                                )}
                            >
                                {option.label}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                        >
                            Urutkan: {sortLabel}
                            <ChevronDown
                                className="size-3.5 text-subtle"
                                aria-hidden="true"
                            />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-52">
                        {SORT_OPTIONS.map((option) => (
                            <DropdownMenuItem
                                key={option.value}
                                onSelect={() => visit({ sort: option.value })}
                                className={cn(
                                    filters.sort === option.value &&
                                        'font-bold text-brand',
                                )}
                            >
                                {option.label}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            {isFiltering ? (
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
                    {Array.from({ length: 8 }).map((_, index) => (
                        <Skeleton
                            key={index}
                            className="aspect-[3/4.6] w-full rounded-[32px] bg-white"
                        />
                    ))}
                </div>
            ) : products.data.length === 0 ? (
                <WorkspaceEmptyState
                    icon={<Package className="size-5" />}
                    title={hasQuery ? 'Tidak ada produk' : 'Belum ada produk'}
                    description={
                        hasQuery || activeCategory
                            ? 'Belum ada produk yang sesuai filter.'
                            : 'Tambahkan produk pertamamu agar tampil di katalog sekolah.'
                    }
                    action={{
                        label: 'Tambah produk',
                        href: sellerProductsCreate().url,
                    }}
                    secondaryAction={
                        hasQuery || activeCategory
                            ? {
                                  label: 'Reset filter',
                                  href: sellerProductsIndex().url,
                              }
                            : undefined
                    }
                />
            ) : (
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
                    {products.data.map((product) => (
                        <ProductCard
                            key={product.id}
                            product={product}
                            onDelete={() => {
                                setDeleteError(undefined);
                                setSelected(product);
                            }}
                        />
                    ))}
                </div>
            )}

            {products.last_page > 1 && (
                <WorkspacePagination
                    links={products.links}
                    currentPage={products.current_page}
                    lastPage={products.last_page}
                    from={products.from}
                    to={products.to}
                    total={products.total}
                    itemLabel="produk"
                />
            )}

            <Dialog
                open={Boolean(selected)}
                onOpenChange={(open) => !open && !deleting && setSelected(null)}
            >
                <DialogContent showCloseButton={!deleting}>
                    <ModalHead icon={Trash2} tone="danger">
                        <DialogTitle>Hapus produk?</DialogTitle>
                        <DialogDescription>
                            {selected?.name} · dihapus permanen
                        </DialogDescription>
                    </ModalHead>
                    <ModalNotice
                        tone={deleteError ? 'danger' : 'warning'}
                        icon={Info}
                    >
                        <span role={deleteError ? 'alert' : undefined}>
                            {deleteError ??
                                'Foto, varian, dan stoknya ikut terhapus. Produk dengan riwayat pesanan tidak bisa dihapus.'}
                        </span>
                    </ModalNotice>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" disabled={deleting}>
                                Batal
                            </Button>
                        </DialogClose>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={deleting}
                            onClick={deleteProduct}
                            aria-busy={deleting}
                        >
                            {deleting && (
                                <Spinner
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            {deleting ? 'Menghapus...' : 'Hapus produk'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </WorkspacePage>
    );
}

function HeaderPill({
    href,
    onClick,
    icon: Icon,
    children,
}: {
    href?: Parameters<typeof Link>[0]['href'];
    onClick?: () => void;
    icon: typeof Search;
    children: React.ReactNode;
}) {
    const className =
        'inline-flex h-11 items-center gap-2 rounded-full bg-white px-[18px] text-[13px] font-bold text-ink transition-colors hover:bg-white/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none';

    if (href) {
        return (
            <Link href={href} className={className}>
                <Icon className="size-4" aria-hidden="true" />
                {children}
            </Link>
        );
    }

    return (
        <button type="button" onClick={onClick} className={className}>
            <Icon className="size-4" aria-hidden="true" />
            {children}
        </button>
    );
}

function CategoryPill({
    active,
    count,
    onClick,
    children,
}: {
    active: boolean;
    count: number;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <button
            type="button"
            aria-pressed={active}
            onClick={onClick}
            className={cn(
                'inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none',
                active
                    ? 'bg-ink text-white'
                    : 'bg-white text-ink hover:bg-white/70',
            )}
        >
            {children}
            <span
                className={cn(
                    'rounded-full px-2 py-px text-[11px] font-bold tabular-nums',
                    active ? 'bg-white/15 text-white' : 'bg-canvas text-subtle',
                )}
            >
                {count}
            </span>
        </button>
    );
}

function ProductCard({
    product,
    onDelete,
}: {
    product: SellerProduct;
    onDelete: () => void;
}) {
    const tag = productTag(product);
    const src = productImageUrl(product.image);

    return (
        <article className="group relative flex flex-col gap-3 rounded-[28px] bg-white p-2.5 sm:rounded-[32px]">
            <div className="relative aspect-[3/4] overflow-hidden rounded-[20px] bg-canvas sm:rounded-[24px]">
                {src ? (
                    <img
                        src={src}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                ) : (
                    <div className="flex size-full items-center justify-center text-subtle">
                        <ImageOff className="size-8" aria-hidden="true" />
                    </div>
                )}
                <span
                    className={cn(
                        'absolute top-2.5 left-2.5 rounded-full px-2.5 py-1 text-[11px] font-bold',
                        tag.className,
                    )}
                >
                    {tag.label}
                </span>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button
                            type="button"
                            aria-label={`Aksi untuk ${product.name}`}
                            className="absolute top-2.5 right-2.5 z-10 flex size-8 items-center justify-center rounded-full bg-white/90 text-ink opacity-100 transition-opacity focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100 sm:aria-expanded:opacity-100"
                        >
                            <MoreHorizontal
                                className="size-4"
                                aria-hidden="true"
                            />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-40">
                        <DropdownMenuItem asChild>
                            <Link href={sellerProductsEdit(product.id)}>
                                <Pencil className="size-4" aria-hidden="true" />
                                Edit
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onSelect={onDelete}
                            className="text-[#B91C1C] focus:text-[#B91C1C]"
                        >
                            <Trash2 className="size-4" aria-hidden="true" />
                            Hapus
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>

            <Link
                href={sellerProductsEdit(product.id)}
                className="flex flex-col gap-1 px-2 after:absolute after:inset-0 after:rounded-[32px] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-brand"
                aria-label={`Edit ${product.name}`}
            >
                <span className="truncate text-[11px] font-semibold text-subtle">
                    {product.category.name}
                </span>
                <span className="line-clamp-1 text-[15px] font-bold text-ink">
                    {product.name}
                </span>
            </Link>

            <VariantStockChips
                label={product.variant_label}
                variants={product.variants}
                showStock={!product.is_pre_order}
                className="px-2"
            />

            <div className="flex items-center gap-2 pb-1 pl-2">
                <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold text-ink tabular-nums">
                    {product.variants.length > 0 && (
                        <span className="mr-1 text-xs font-semibold text-subtle">
                            mulai
                        </span>
                    )}
                    {formatRupiah(product.price)}
                </span>
                <span className="shrink-0 rounded-full bg-canvas px-3 py-1.5 text-xs font-semibold text-ink">
                    {stockLabel(product)}
                </span>
            </div>
        </article>
    );
}

SellerProductsIndex.layout = {
    breadcrumbs: [{ title: 'Produk Seller', href: sellerProductsIndex() }],
};
