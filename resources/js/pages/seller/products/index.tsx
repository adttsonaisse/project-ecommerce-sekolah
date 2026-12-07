import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowUpDown,
    Download,
    FileSpreadsheet,
    Package,
    Pencil,
    Plus,
    Search,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    WorkspaceEmptyState,
    WorkspaceFilterBar,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspaceHeaderLinkButton,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { cn } from '@/lib/utils';
import {
    create as sellerProductsCreate,
    destroy as sellerProductsDestroy,
    edit as sellerProductsEdit,
    exportMethod as sellerProductsExport,
    index as sellerProductsIndex,
} from '@/routes/seller/products';
import { index as sellerProductsImport } from '@/routes/seller/products/import';

type ProductStatus = 'draft' | 'pending' | 'approved' | 'rejected';

type SellerProduct = {
    id: number;
    name: string;
    slug: string;
    category: { id: number; name: string; slug: string };
    price: number;
    stock: number;
    is_pre_order: boolean;
    fulfillment_type: { code: 'ready_stock' | 'pre_order'; label: string };
    pre_order_estimate_days: number | null;
    pre_order_deadline: string | null;
    pre_order_min_quantity: number | null;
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

type SellerProductsIndexProps = {
    products: Paginator<SellerProduct>;
    categories: { id: number; name: string; slug: string }[];
    filters: {
        q: string;
        status: string;
        category_id: string | number;
        stock: string;
    };
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

type SortKey = 'name' | 'category' | 'price' | 'stock' | 'status';
type SortOrder = 'asc' | 'desc';

export default function SellerProductsIndex({
    products,
    categories,
    filters,
}: SellerProductsIndexProps) {
    const { flash } = usePage().props as {
        flash: { success?: string; error?: string };
    };
    const [q, setQ] = useState(filters.q);
    const [status, setStatus] = useState(filters.status || '');
    const [categoryId, setCategoryId] = useState(
        String(filters.category_id || ''),
    );
    const [stock, setStock] = useState(filters.stock || '');
    const [selected, setSelected] = useState<SellerProduct | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string>();
    const [sortKey, setSortKey] = useState<SortKey | null>(null);
    const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
    const [isFiltering, setIsFiltering] = useState(false);

    const handleSort = (key: SortKey) => {
        if (sortKey === key) {
            setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortKey(key);
            setSortOrder('asc');
        }
    };

    const sortedData = useMemo(() => {
        if (!sortKey) {
            return products.data;
        }

        const copy = [...products.data];
        copy.sort((a, b) => {
            let aVal: string | number = '';
            let bVal: string | number = '';

            switch (sortKey) {
                case 'name':
                    aVal = a.name.toLowerCase();
                    bVal = b.name.toLowerCase();
                    break;
                case 'category':
                    aVal = a.category.name.toLowerCase();
                    bVal = b.category.name.toLowerCase();
                    break;
                case 'price':
                    aVal = a.price;
                    bVal = b.price;
                    break;
                case 'stock':
                    aVal = a.is_pre_order ? -1 : a.stock;
                    bVal = b.is_pre_order ? -1 : b.stock;
                    break;
                case 'status':
                    aVal = a.status.label.toLowerCase();
                    bVal = b.status.label.toLowerCase();
                    break;
            }

            if (aVal < bVal) {
                return sortOrder === 'asc' ? -1 : 1;
            }

            if (aVal > bVal) {
                return sortOrder === 'asc' ? 1 : -1;
            }

            return 0;
        });

        return copy;
    }, [products.data, sortKey, sortOrder]);

    const submitFilters = (event: React.FormEvent) => {
        event.preventDefault();
        setIsFiltering(true);
        router.get(
            sellerProductsIndex(),
            Object.fromEntries(
                Object.entries({
                    q,
                    status: status === 'all' ? '' : status,
                    category_id: categoryId === 'all' ? '' : categoryId,
                    stock: stock === 'all' ? '' : stock,
                }).filter(([, value]) => value),
            ),
            {
                preserveState: true,
                replace: true,
                onFinish: () => setIsFiltering(false),
            },
        );
    };

    const resetFilters = () => {
        setQ('');
        setStatus('');
        setCategoryId('');
        setStock('');
        setIsFiltering(true);
        router.get(sellerProductsIndex().url, undefined, {
            onFinish: () => setIsFiltering(false),
        });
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

    const columns: {
        key: SortKey | 'actions';
        label: string;
        sortable: boolean;
    }[] = [
        { key: 'name', label: 'Nama', sortable: true },
        { key: 'category', label: 'Kategori', sortable: true },
        { key: 'price', label: 'Harga', sortable: true },
        { key: 'stock', label: 'Stok', sortable: true },
        { key: 'status', label: 'Status', sortable: true },
        { key: 'actions', label: 'Aksi', sortable: false },
    ];

    const isEmpty = !isFiltering && sortedData.length === 0;

    const exportUrl = sellerProductsExport.url({
        query: Object.fromEntries(
            Object.entries({
                q: q.trim(),
                status: status === 'all' ? '' : status,
                category_id: categoryId === 'all' ? '' : categoryId,
                stock: stock === 'all' ? '' : stock,
            }).filter(([, value]) => Boolean(value)),
        ),
    });

    return (
        <WorkspacePage>
            <Head title="Produk Seller" />

            <WorkspaceHeader
                title="Produk Toko"
                description="Kelola daftar produk, harga, stok, dan status moderasi."
                badge={
                    <WorkspaceStatusBadge
                        tone="info"
                        label={`${products.total} produk`}
                    />
                }
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline">
                            <a href={exportUrl} download>
                                <Download
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Export Excel
                            </a>
                        </Button>
                        <WorkspaceHeaderLinkButton
                            href={sellerProductsImport()}
                            variant="outline"
                        >
                            <FileSpreadsheet
                                className="size-4"
                                aria-hidden="true"
                            />
                            Import Excel
                        </WorkspaceHeaderLinkButton>
                        <WorkspaceHeaderLinkButton
                            href={sellerProductsCreate()}
                        >
                            <Plus className="size-4" />
                            Tambah Produk
                        </WorkspaceHeaderLinkButton>
                    </div>
                }
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            <WorkspaceFilterBar onSubmit={submitFilters}>
                <div className="grid w-full gap-3 md:grid-cols-2 xl:grid-cols-[1fr_11rem_11rem_10rem_auto]">
                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6e6e73]"
                            aria-hidden="true"
                        />
                        <Input
                            id="q"
                            value={q}
                            onChange={(event) => setQ(event.target.value)}
                            placeholder="Cari produk..."
                            aria-label="Cari produk"
                            className="pl-9"
                        />
                    </div>
                    <Select value={status} onValueChange={setStatus}>
                        <SelectTrigger
                            aria-label="Filter status"
                            className="w-full"
                        >
                            <SelectValue placeholder="Pilih status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectLabel>Status</SelectLabel>
                                <SelectItem value="all">
                                    Semua status
                                </SelectItem>
                                <SelectItem value="draft">Draft</SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="approved">
                                    Disetujui
                                </SelectItem>
                                <SelectItem value="rejected">
                                    Ditolak
                                </SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <Select value={categoryId} onValueChange={setCategoryId}>
                        <SelectTrigger
                            aria-label="Filter kategori"
                            className="w-full"
                        >
                            <SelectValue placeholder="Pilih kategori" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectLabel>Kategori</SelectLabel>
                                <SelectItem value="all">
                                    Semua kategori
                                </SelectItem>
                                {categories.map((category) => (
                                    <SelectItem
                                        key={category.id}
                                        value={String(category.id)}
                                    >
                                        {category.name}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <Select value={stock} onValueChange={setStock}>
                        <SelectTrigger
                            aria-label="Filter kondisi stok"
                            className="w-full"
                        >
                            <SelectValue placeholder="Kondisi stok" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                <SelectLabel>Kondisi stok</SelectLabel>
                                <SelectItem value="all">Semua stok</SelectItem>
                                <SelectItem value="low">Stok rendah</SelectItem>
                                <SelectItem value="out">Stok habis</SelectItem>
                            </SelectGroup>
                        </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                        <Button type="submit" disabled={isFiltering}>
                            {isFiltering && (
                                <Spinner
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            Terapkan
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={resetFilters}
                        >
                            Reset
                        </Button>
                    </div>
                </div>
            </WorkspaceFilterBar>

            <WorkspaceSection
                title="Katalog Produk"
                description={`${products.from ?? 0}-${products.to ?? 0} dari ${products.total} produk`}
                noPadding
            >
                <div className="hidden overflow-x-auto bg-white md:block">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                {columns.map((col) => (
                                    <TableHead key={col.key} className="px-5">
                                        {col.sortable ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleSort(
                                                        col.key as SortKey,
                                                    )
                                                }
                                                className="inline-flex items-center gap-1.5 font-semibold text-[#1d1d1f] hover:text-[#0071e3]"
                                            >
                                                {col.label}
                                                <ArrowUpDown
                                                    className={cn(
                                                        'size-3.5 shrink-0',
                                                        sortKey === col.key
                                                            ? 'text-[#0071e3]'
                                                            : 'text-[#6e6e73]',
                                                    )}
                                                />
                                            </button>
                                        ) : (
                                            <span className="block text-right">
                                                {col.label}
                                            </span>
                                        )}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isFiltering ? (
                                Array.from({ length: 5 }).map((_, idx) => (
                                    <TableRow key={`skeleton-${idx}`}>
                                        <TableCell className="px-5" colSpan={6}>
                                            <Skeleton className="h-6 w-full rounded" />
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : isEmpty ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="p-0">
                                        <WorkspaceEmptyState
                                            icon={
                                                <Package className="size-5" />
                                            }
                                            title="Tidak ada produk"
                                            description="Belum ada produk yang sesuai filter. Tambah produk baru atau reset filter."
                                            action={{
                                                label: 'Tambah Produk',
                                                href: sellerProductsCreate()
                                                    .url,
                                            }}
                                            secondaryAction={{
                                                label: 'Reset Filter',
                                                href: sellerProductsIndex().url,
                                            }}
                                        />
                                    </TableCell>
                                </TableRow>
                            ) : (
                                sortedData.map((product) => (
                                    <TableRow key={product.id}>
                                        <TableCell className="min-w-48 px-5 font-medium">
                                            <p className="font-semibold text-[#1d1d1f]">
                                                {product.name}
                                            </p>
                                            {product.is_pre_order && (
                                                <p className="mt-0.5 text-xs font-medium text-[#9a5500]">
                                                    PO{' '}
                                                    {
                                                        product.pre_order_estimate_days
                                                    }{' '}
                                                    hari
                                                    {product.pre_order_deadline &&
                                                        ` / Deadline ${product.pre_order_deadline}`}
                                                </p>
                                            )}
                                        </TableCell>
                                        <TableCell className="px-5 text-[#6e6e73]">
                                            {product.category.name}
                                        </TableCell>
                                        <TableCell className="px-5 font-semibold text-[#1d1d1f] tabular-nums">
                                            {formatRupiah(product.price)}
                                        </TableCell>
                                        <TableCell className="px-5">
                                            {product.is_pre_order ? (
                                                <WorkspaceStatusBadge
                                                    tone="warning"
                                                    label="Pre-Order"
                                                />
                                            ) : (
                                                <span className="font-medium text-[#1d1d1f] tabular-nums">
                                                    {product.stock}
                                                </span>
                                            )}
                                        </TableCell>
                                        <TableCell className="px-5">
                                            <WorkspaceStatusBadge
                                                status={product.status.code}
                                                label={product.status.label}
                                            />
                                        </TableCell>
                                        <TableCell className="px-5">
                                            <div className="flex justify-end gap-2">
                                                <Button
                                                    asChild
                                                    variant="outline"
                                                    size="sm"
                                                    className="min-h-11 sm:min-h-9"
                                                    aria-label={`Edit ${product.name}`}
                                                >
                                                    <Link
                                                        href={sellerProductsEdit(
                                                            product.id,
                                                        )}
                                                    >
                                                        <Pencil className="size-3.5" />
                                                        Edit
                                                    </Link>
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        setDeleteError(
                                                            undefined,
                                                        );
                                                        setSelected(product);
                                                    }}
                                                    className="min-h-11 border-[#ff3b30]/30 text-[#c92a22] hover:bg-[#ff3b30]/10 sm:min-h-9"
                                                    aria-label={`Hapus ${product.name}`}
                                                >
                                                    <Trash2 className="size-3.5" />
                                                    Hapus
                                                </Button>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>

                <div className="divide-y divide-[#d2d2d7]/60 bg-white md:hidden">
                    {isFiltering ? (
                        <div className="space-y-3 p-4">
                            {Array.from({ length: 3 }).map((_, idx) => (
                                <Skeleton
                                    key={`ms-${idx}`}
                                    className="h-24 w-full rounded-[8px]"
                                />
                            ))}
                        </div>
                    ) : isEmpty ? (
                        <WorkspaceEmptyState
                            icon={<Package className="size-5" />}
                            title="Tidak ada produk"
                            description="Belum ada produk yang sesuai filter."
                            action={{
                                label: 'Tambah Produk',
                                href: sellerProductsCreate().url,
                            }}
                            secondaryAction={{
                                label: 'Reset Filter',
                                href: sellerProductsIndex().url,
                            }}
                        />
                    ) : (
                        sortedData.map((product) => (
                            <div
                                key={`mobile-${product.id}`}
                                className="space-y-3 p-4"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-semibold text-[#1d1d1f]">
                                            {product.name}
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#6e6e73]">
                                            {product.category.name}
                                        </p>
                                        {product.is_pre_order && (
                                            <p className="mt-0.5 text-xs font-medium text-[#9a5500]">
                                                PO{' '}
                                                {
                                                    product.pre_order_estimate_days
                                                }{' '}
                                                hari
                                            </p>
                                        )}
                                    </div>
                                    <WorkspaceStatusBadge
                                        status={product.status.code}
                                        label={product.status.label}
                                    />
                                </div>

                                <div className="flex items-center justify-between text-sm">
                                    <span className="font-semibold text-[#1d1d1f] tabular-nums">
                                        {formatRupiah(product.price)}
                                    </span>
                                    {product.is_pre_order ? (
                                        <WorkspaceStatusBadge
                                            tone="warning"
                                            label="Pre-Order"
                                        />
                                    ) : (
                                        <span className="text-xs font-medium text-[#6e6e73] tabular-nums">
                                            Stok {product.stock}
                                        </span>
                                    )}
                                </div>

                                <div className="flex gap-2">
                                    <Button
                                        asChild
                                        variant="outline"
                                        className="min-h-11 flex-1"
                                    >
                                        <Link
                                            href={sellerProductsEdit(
                                                product.id,
                                            )}
                                            aria-label={`Edit ${product.name}`}
                                        >
                                            <Pencil className="size-4" />
                                            Edit
                                        </Link>
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => {
                                            setDeleteError(undefined);
                                            setSelected(product);
                                        }}
                                        className="min-h-11 flex-1 border-[#ff3b30]/30 text-[#c92a22] hover:bg-[#ff3b30]/10"
                                        aria-label={`Hapus ${product.name}`}
                                    >
                                        <Trash2 className="size-4" />
                                        Hapus
                                    </Button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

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
            </WorkspaceSection>

            <Dialog
                open={Boolean(selected)}
                onOpenChange={(open) => !open && !deleting && setSelected(null)}
            >
                <DialogContent
                    className="bg-white p-6"
                    showCloseButton={!deleting}
                >
                    <DialogHeader>
                        <DialogTitle>Hapus produk?</DialogTitle>
                        <DialogDescription>
                            {selected?.name} akan dihapus permanen. Produk
                            dengan riwayat pesanan tidak dapat dihapus.
                        </DialogDescription>
                        {deleteError && (
                            <p
                                role="alert"
                                className="rounded-[8px] border-l-4 border-l-[#ff3b30] bg-[#f5f5f7] px-3 py-2 text-sm text-[#c92a22]"
                            >
                                {deleteError}
                            </p>
                        )}
                    </DialogHeader>
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button
                                variant="outline"
                                disabled={deleting}
                                className="min-h-11 sm:min-h-9"
                            >
                                Batal
                            </Button>
                        </DialogClose>
                        <Button
                            type="button"
                            variant="destructive"
                            disabled={deleting}
                            onClick={deleteProduct}
                            className="min-h-11 sm:min-h-9"
                            aria-busy={deleting}
                        >
                            {deleting && (
                                <Spinner
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            )}
                            {deleting ? 'Menghapus...' : 'Hapus'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </WorkspacePage>
    );
}

SellerProductsIndex.layout = {
    breadcrumbs: [{ title: 'Produk Seller', href: sellerProductsIndex() }],
};
