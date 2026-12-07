import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpDown,
    Boxes,
    PackageCheck,
    Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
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
import { Label } from '@/components/ui/label';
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
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatCard,
    WorkspaceStatGrid,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { cn } from '@/lib/utils';
import {
    index as inventoryIndex,
    update as inventoryUpdate,
} from '@/routes/seller/inventory';
import { create as sellerProductsCreate } from '@/routes/seller/products';

type ProductStatus = 'draft' | 'pending' | 'approved' | 'rejected';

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
    summary: { total: number; low_stock: number; out_of_stock: number };
    filters: { q: string; stock: string };
};

type SortKey = 'name' | 'stock' | 'status';
type SortOrder = 'asc' | 'desc';

export default function SellerInventoryIndex({
    products,
    summary,
    filters,
}: InventoryProps) {
    const { flash } = usePage().props as {
        flash: { success?: string; error?: string };
    };
    const [q, setQ] = useState(filters.q);
    const [stockFilter, setStockFilter] = useState(filters.stock || '');
    const [selected, setSelected] = useState<InventoryProduct | null>(null);
    const [stock, setStock] = useState('0');
    const [stockError, setStockError] = useState<string>();
    const [processing, setProcessing] = useState(false);
    const [isFiltering, setIsFiltering] = useState(false);
    const [sortKey, setSortKey] = useState<SortKey | null>(null);
    const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

    const openStockEditor = (product: InventoryProduct) => {
        setSelected(product);
        setStock(String(product.stock));
        setStockError(undefined);
    };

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
                case 'stock':
                    aVal = a.stock;
                    bVal = b.stock;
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
            inventoryIndex(),
            Object.fromEntries(
                Object.entries({
                    q,
                    stock: stockFilter === 'all' ? '' : stockFilter,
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
        setStockFilter('');
        setIsFiltering(true);
        router.get(inventoryIndex().url, undefined, {
            onFinish: () => setIsFiltering(false),
        });
    };

    const updateStock = (event: React.FormEvent) => {
        event.preventDefault();

        if (!selected) {
            return;
        }

        router.patch(
            inventoryUpdate(selected.id),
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

    const isEmpty = !isFiltering && sortedData.length === 0;
    const columns: {
        key: SortKey | 'category' | 'condition' | 'actions';
        label: string;
        sortable: boolean;
    }[] = [
        { key: 'name', label: 'Produk', sortable: true },
        { key: 'category', label: 'Kategori', sortable: false },
        { key: 'status', label: 'Moderasi', sortable: true },
        { key: 'stock', label: 'Stok', sortable: true },
        { key: 'condition', label: 'Kondisi', sortable: false },
        { key: 'actions', label: 'Aksi', sortable: false },
    ];

    return (
        <WorkspacePage>
            <Head title="Inventori" />

            <WorkspaceHeader
                title="Inventori"
                description="Pantau dan perbarui stok produk toko."
            />

            <WorkspaceFlashBanner success={flash.success} error={flash.error} />

            <WorkspaceStatGrid columns={3}>
                <WorkspaceStatCard
                    label="Total Produk"
                    value={summary.total}
                    hint="Seluruh produk aktif dan draf"
                    icon={<Boxes className="size-4" />}
                    tone="primary"
                />
                <WorkspaceStatCard
                    label="Stok Rendah"
                    value={summary.low_stock}
                    hint="Perlu segera restock"
                    icon={<AlertTriangle className="size-4" />}
                    tone={summary.low_stock > 0 ? 'warning' : 'default'}
                />
                <WorkspaceStatCard
                    label="Stok Habis"
                    value={summary.out_of_stock}
                    hint="Tidak tersedia untuk dibeli"
                    icon={<PackageCheck className="size-4" />}
                    tone={summary.out_of_stock > 0 ? 'danger' : 'default'}
                />
            </WorkspaceStatGrid>

            <WorkspaceFilterBar onSubmit={submitFilters}>
                <div className="grid w-full gap-3 sm:grid-cols-[1fr_12rem_auto]">
                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6e6e73]"
                            aria-hidden="true"
                        />
                        <Input
                            value={q}
                            onChange={(event) => setQ(event.target.value)}
                            placeholder="Cari produk..."
                            aria-label="Cari produk"
                            className="pl-9"
                        />
                    </div>
                    <Select value={stockFilter} onValueChange={setStockFilter}>
                        <SelectTrigger
                            aria-label="Filter kondisi stok"
                            className="w-full"
                        >
                            <SelectValue placeholder="Pilih kondisi stok" />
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
                title="Daftar Stok"
                description={`${products.from ?? 0}-${products.to ?? 0} dari ${products.total} produk`}
                noPadding
            >
                <div className="hidden overflow-x-auto bg-white md:block">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                {columns.map((col) => (
                                    <TableHead key={col.label} className="px-5">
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
                                            col.label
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
                                            icon={<Boxes className="size-5" />}
                                            title="Tidak ada produk"
                                            description="Tidak ada produk yang sesuai filter. Ubah kata kunci atau tambah produk baru."
                                            action={{
                                                label: 'Tambah Produk',
                                                href: sellerProductsCreate()
                                                    .url,
                                            }}
                                            secondaryAction={{
                                                label: 'Reset Filter',
                                                href: inventoryIndex().url,
                                            }}
                                        />
                                    </TableCell>
                                </TableRow>
                            ) : (
                                sortedData.map((product) => (
                                    <TableRow key={product.id}>
                                        <TableCell className="min-w-52 px-5 font-semibold text-[#1d1d1f]">
                                            {product.name}
                                        </TableCell>
                                        <TableCell className="px-5 text-[#6e6e73]">
                                            {product.category.name}
                                        </TableCell>
                                        <TableCell className="px-5">
                                            <WorkspaceStatusBadge
                                                status={product.status.code}
                                                label={product.status.label}
                                            />
                                        </TableCell>
                                        <TableCell className="px-5 text-base font-semibold text-[#1d1d1f] tabular-nums">
                                            {product.stock}
                                        </TableCell>
                                        <TableCell className="px-5">
                                            <WorkspaceStatusBadge
                                                tone={
                                                    product.is_out_of_stock
                                                        ? 'danger'
                                                        : product.is_low_stock
                                                          ? 'warning'
                                                          : 'success'
                                                }
                                                label={
                                                    product.is_out_of_stock
                                                        ? 'Habis'
                                                        : product.is_low_stock
                                                          ? 'Rendah'
                                                          : 'Aman'
                                                }
                                            />
                                        </TableCell>
                                        <TableCell className="px-5 text-right">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="min-h-11 sm:min-h-9"
                                                onClick={() =>
                                                    openStockEditor(product)
                                                }
                                                aria-label={`Edit stok ${product.name}`}
                                            >
                                                Edit Stok
                                            </Button>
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
                            icon={<Boxes className="size-5" />}
                            title="Tidak ada produk"
                            description="Tidak ada produk yang sesuai filter."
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
                                    </div>
                                    <WorkspaceStatusBadge
                                        status={product.status.code}
                                        label={product.status.label}
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-2 text-sm">
                                    <span className="font-semibold text-[#1d1d1f] tabular-nums">
                                        Stok {product.stock}
                                    </span>
                                    <WorkspaceStatusBadge
                                        tone={
                                            product.is_out_of_stock
                                                ? 'danger'
                                                : product.is_low_stock
                                                  ? 'warning'
                                                  : 'success'
                                        }
                                        label={
                                            product.is_out_of_stock
                                                ? 'Habis'
                                                : product.is_low_stock
                                                  ? 'Rendah'
                                                  : 'Aman'
                                        }
                                    />
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => openStockEditor(product)}
                                    className="min-h-11 w-full"
                                    aria-label={`Edit stok ${product.name}`}
                                >
                                    Edit Stok
                                </Button>
                            </div>
                        ))
                    )}
                </div>

                {products.last_page > 1 && (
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
                )}
            </WorkspaceSection>

            <Dialog
                open={Boolean(selected)}
                onOpenChange={(open) =>
                    !open && !processing && setSelected(null)
                }
            >
                <DialogContent
                    className="bg-white p-6"
                    showCloseButton={!processing}
                    aria-describedby="stock-dialog-desc"
                >
                    <DialogHeader>
                        <DialogTitle>Edit Stok</DialogTitle>
                        <DialogDescription id="stock-dialog-desc">
                            Perbarui stok {selected?.name}. Status moderasi
                            produk tidak berubah.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={updateStock} className="space-y-4">
                        <div className="grid gap-2">
                            <Label htmlFor="stock">Jumlah stok</Label>
                            <Input
                                id="stock"
                                type="number"
                                min={0}
                                max={100000}
                                required
                                value={stock}
                                onChange={(event) =>
                                    setStock(event.target.value)
                                }
                                aria-invalid={Boolean(stockError)}
                                aria-describedby={
                                    stockError ? 'stock-error' : undefined
                                }
                            />
                            <InputError message={stockError} id="stock-error" />
                        </div>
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
                                disabled={processing}
                                aria-busy={processing}
                            >
                                {processing && (
                                    <Spinner
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                                {processing ? 'Menyimpan...' : 'Simpan Stok'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </WorkspacePage>
    );
}

SellerInventoryIndex.layout = {
    breadcrumbs: [{ title: 'Inventori', href: inventoryIndex() }],
};
