import { Head, router } from '@inertiajs/react';
import { Download, Package, Search } from 'lucide-react';
import { useState } from 'react';
import { ProductQuickView } from '@/components/admin/product-quick-view';
import type { AdminProduct } from '@/components/admin/product-quick-view';
import { ProductRowMenu } from '@/components/admin/product-row-menu';
import {
    EXCEL_OR_CSV,
    ExportDialog,
    downloadFile,
} from '@/components/export-dialog';
import type { ExportSection, ExportValues } from '@/components/export-dialog';
import { Button } from '@/components/ui/button';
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
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';
import { exportMethod as adminProductsExport } from '@/routes/admin/products';

type ProductStatus = AdminProduct['status']['code'];

type Paginator<T> = {
    data: T[];
    links?: PaginationLinkItem[];
    prev_page_url?: string | null;
    next_page_url?: string | null;
    current_page?: number;
    last_page?: number;
    from: number | null;
    to: number | null;
    total: number;
};

type Props = {
    products: Paginator<AdminProduct>;
    categories: { id: number; name: string; slug: string }[];
    statuses: { code: ProductStatus; name: string }[];
    filters: { q: string; status: string; category_id: string | number };
};

const EXPORT_SECTIONS: ExportSection[] = [
    {
        key: 'columns',
        label: 'Kolom',
        type: 'check',
        options: [
            { value: 'name', label: 'Nama' },
            { value: 'seller', label: 'Penjual' },
            { value: 'category', label: 'Kategori' },
            { value: 'price', label: 'Harga' },
            { value: 'stock', label: 'Stok' },
            { value: 'sold', label: 'Terjual' },
            { value: 'rating', label: 'Rating' },
            { value: 'status', label: 'Status' },
        ],
    },
    EXCEL_OR_CSV,
];

export default function AdminProductsIndex({
    products,
    categories,
    statuses,
    filters,
}: Props) {
    const [q, setQ] = useState(filters.q);
    const [exportOpen, setExportOpen] = useState(false);
    const [viewed, setViewed] = useState<AdminProduct>();
    const [viewOpen, setViewOpen] = useState(false);
    const quickView = (product: AdminProduct) => {
        setViewed(product);
        setViewOpen(true);
    };
    const [status, setStatus] = useState(filters.status || '');
    const [categoryId, setCategoryId] = useState(
        String(filters.category_id || ''),
    );

    const submitFilters = (event: React.FormEvent) => {
        event.preventDefault();
        router.get(
            '/admin/products',
            Object.fromEntries(
                Object.entries({
                    q,
                    status: status === 'all' ? '' : status,
                    category_id: categoryId === 'all' ? '' : categoryId,
                }).filter(([, value]) => value),
            ),
            { preserveState: true, replace: true },
        );
    };

    // Exports what the list shows, not what is typed but not applied yet.
    const exportProducts = (values: ExportValues) =>
        downloadFile(
            adminProductsExport.url({
                query: {
                    ...(values.scope[0] === 'live'
                        ? { status: 'approved' }
                        : Object.fromEntries(
                              Object.entries(filters).filter(([, value]) =>
                                  Boolean(value),
                              ),
                          )),
                    columns: values.columns,
                    format: values.format[0],
                },
            }),
        );

    const hasFilters = Boolean(
        filters.q || filters.status || filters.category_id,
    );

    return (
        <>
            <Head title="Produk Admin" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Katalog Produk"
                    description={`Pantau seluruh produk penjual, status moderasi, stok, dan jumlah terjual (${products.total} produk).`}
                    actions={
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setExportOpen(true)}
                        >
                            <Download className="size-4" aria-hidden="true" />
                            Ekspor
                        </Button>
                    }
                />

                <WorkspaceFilterBar onSubmit={submitFilters}>
                    <div className="grid gap-3 lg:grid-cols-[1fr_12rem_12rem_auto]">
                        <div className="relative">
                            <Label htmlFor="search-product" className="sr-only">
                                Cari produk
                            </Label>
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle"
                                aria-hidden="true"
                            />
                            <Input
                                id="search-product"
                                value={q}
                                onChange={(event) => setQ(event.target.value)}
                                placeholder="Nama produk, slug, atau penjual..."
                                className="pl-10"
                            />
                        </div>
                        <Select value={status} onValueChange={setStatus}>
                            <SelectTrigger
                                aria-label="Filter status produk"
                                className="w-full"
                            >
                                <SelectValue placeholder="Semua status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    <SelectLabel>Status</SelectLabel>
                                    <SelectItem value="all">
                                        Semua status
                                    </SelectItem>
                                    {statuses.map((item) => (
                                        <SelectItem
                                            key={item.code}
                                            value={item.code}
                                        >
                                            {item.name}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        <Select
                            value={categoryId}
                            onValueChange={setCategoryId}
                        >
                            <SelectTrigger
                                aria-label="Filter kategori produk"
                                className="w-full"
                            >
                                <SelectValue placeholder="Semua kategori" />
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
                        <div className="flex gap-2">
                            <Button
                                type="submit"
                                className="flex-1 lg:flex-none"
                            >
                                Terapkan
                            </Button>
                            {(filters.q ||
                                filters.status ||
                                filters.category_id) && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setQ('');
                                        setStatus('');
                                        setCategoryId('');
                                        router.get('/admin/products');
                                    }}
                                >
                                    Reset
                                </Button>
                            )}
                        </div>
                    </div>
                </WorkspaceFilterBar>

                <WorkspaceSection
                    title="Daftar Produk"
                    description={`${products.from ?? 0} sampai ${products.to ?? 0} dari ${products.total} produk`}
                    noPadding
                >
                    {products.data.length === 0 ? (
                        <div className="p-4 sm:p-5">
                            <WorkspaceEmptyState
                                icon={Package}
                                title="Produk tidak ditemukan"
                                description="Ubah kata kunci pencarian atau pilih status dan kategori lain."
                            />
                        </div>
                    ) : (
                        <>
                            {/* Mobile & Tablet Cards */}
                            <div className="divide-y divide-line/60 bg-canvas md:hidden">
                                {products.data.map((product) => (
                                    <div
                                        key={product.id}
                                        className="space-y-2.5 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="font-heading font-extrabold text-ink">
                                                    {product.name}
                                                </p>
                                                <p className="mt-0.5 text-xs text-subtle">
                                                    {product.seller.name} ·{' '}
                                                    {product.category.name}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1">
                                                <WorkspaceStatusBadge
                                                    status={product.status.code}
                                                    label={product.status.label}
                                                />
                                                <ProductRowMenu
                                                    product={product}
                                                    onQuickView={() =>
                                                        quickView(product)
                                                    }
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-3 gap-2 rounded-[16px] bg-white p-3 text-xs">
                                            <div>
                                                <p className="text-subtle">
                                                    Harga
                                                </p>
                                                <p className="mt-0.5 font-semibold text-ink tabular-nums">
                                                    {formatRupiah(
                                                        product.price,
                                                    )}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-subtle">
                                                    Stok
                                                </p>
                                                <p className="mt-0.5 font-semibold text-ink tabular-nums">
                                                    {product.stock}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-subtle">
                                                    Terjual
                                                </p>
                                                <p className="mt-0.5 font-semibold text-ink tabular-nums">
                                                    {product.order_items_count}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden bg-canvas md:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Produk</TableHead>
                                            <TableHead>Penjual</TableHead>
                                            <TableHead>Kategori</TableHead>
                                            <TableHead>Harga</TableHead>
                                            <TableHead>Stok</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Terjual</TableHead>
                                            <TableHead className="w-12">
                                                <span className="sr-only">
                                                    Aksi
                                                </span>
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {products.data.map((product) => (
                                            <TableRow key={product.id}>
                                                <TableCell>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            quickView(product)
                                                        }
                                                        className="rounded-md text-left font-semibold text-ink outline-none hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/35"
                                                    >
                                                        {product.name}
                                                    </button>
                                                    <p className="text-xs text-subtle">
                                                        {product.slug}
                                                    </p>
                                                </TableCell>
                                                <TableCell>
                                                    <p className="font-medium text-ink">
                                                        {product.seller.name}
                                                    </p>
                                                    <p className="text-xs text-subtle">
                                                        {product.seller.email}
                                                    </p>
                                                </TableCell>
                                                <TableCell>
                                                    {product.category.name}
                                                </TableCell>
                                                <TableCell className="font-semibold text-ink tabular-nums">
                                                    {formatRupiah(
                                                        product.price,
                                                    )}
                                                </TableCell>
                                                <TableCell className="tabular-nums">
                                                    {product.stock}
                                                </TableCell>
                                                <TableCell>
                                                    <WorkspaceStatusBadge
                                                        status={
                                                            product.status.code
                                                        }
                                                        label={
                                                            product.status.label
                                                        }
                                                    />
                                                </TableCell>
                                                <TableCell className="tabular-nums">
                                                    {product.order_items_count}
                                                </TableCell>
                                                <TableCell>
                                                    <ProductRowMenu
                                                        product={product}
                                                        onQuickView={() =>
                                                            quickView(product)
                                                        }
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </>
                    )}
                </WorkspaceSection>

                <WorkspacePagination
                    links={products.links}
                    prevUrl={products.prev_page_url}
                    nextUrl={products.next_page_url}
                    currentPage={products.current_page}
                    lastPage={products.last_page}
                    from={products.from}
                    to={products.to}
                    total={products.total}
                    itemLabel="produk"
                />

                <ProductQuickView
                    product={viewed}
                    open={viewOpen}
                    onOpenChange={setViewOpen}
                />
                <ExportDialog
                    open={exportOpen}
                    onOpenChange={setExportOpen}
                    title="Ekspor produk"
                    description="Katalog semua penjual dan UP Jurusan"
                    sections={[
                        {
                            key: 'scope',
                            label: 'Produk yang mana',
                            type: 'choice',
                            options: [
                                {
                                    value: 'filtered',
                                    label: hasFilters
                                        ? 'Sesuai filter'
                                        : 'Semua produk',
                                    description: `${products.total} produk`,
                                },
                                {
                                    value: 'live',
                                    label: 'Hanya yang tayang',
                                    description: 'Status disetujui',
                                },
                            ],
                        },
                        ...EXPORT_SECTIONS,
                    ]}
                    submitLabel={(values) =>
                        values.scope[0] === 'filtered'
                            ? `Ekspor ${products.total} baris`
                            : 'Ekspor produk'
                    }
                    onExport={exportProducts}
                />
            </WorkspacePage>
        </>
    );
}

AdminProductsIndex.layout = {
    breadcrumbs: [{ title: 'Produk', href: '/admin/products' }],
};
