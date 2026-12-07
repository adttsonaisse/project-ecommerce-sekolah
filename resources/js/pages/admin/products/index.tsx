import { Head, router } from '@inertiajs/react';
import { Download, Package, Search } from 'lucide-react';
import { useState } from 'react';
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

type ProductStatus = 'draft' | 'pending' | 'approved' | 'rejected';

type AdminProduct = {
    id: number;
    name: string;
    slug: string;
    price: number;
    stock: number;
    order_items_count: number;
    status: { code: ProductStatus; label: string };
    seller: { id: number; name: string; email: string };
    category: { id: number; name: string; slug: string };
};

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

export default function AdminProductsIndex({
    products,
    categories,
    statuses,
    filters,
}: Props) {
    const [q, setQ] = useState(filters.q);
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

    const exportUrl = adminProductsExport.url({
        query: Object.fromEntries(
            Object.entries({
                q: q.trim(),
                status: status === 'all' ? '' : status,
                category_id: categoryId === 'all' ? '' : categoryId,
            }).filter(([, value]) => Boolean(value)),
        ),
    });

    return (
        <>
            <Head title="Produk Admin" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Katalog Produk"
                    description={`Pantau seluruh produk penjual, status moderasi, stok, dan jumlah terjual (${products.total} produk).`}
                    actions={
                        <Button asChild variant="outline">
                            <a href={exportUrl} download>
                                <Download
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Export Excel
                            </a>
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
                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#6e6e73]"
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
                            <div className="divide-y divide-[#d2d2d7]/60 bg-white md:hidden">
                                {products.data.map((product) => (
                                    <div
                                        key={product.id}
                                        className="space-y-2.5 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="font-heading font-semibold text-[#1d1d1f]">
                                                    {product.name}
                                                </p>
                                                <p className="mt-0.5 text-xs text-[#6e6e73]">
                                                    {product.seller.name} ·{' '}
                                                    {product.category.name}
                                                </p>
                                            </div>
                                            <WorkspaceStatusBadge
                                                status={product.status.code}
                                                label={product.status.label}
                                            />
                                        </div>

                                        <div className="grid grid-cols-3 gap-2 rounded-[8px] bg-[#f5f5f7] p-3 text-xs">
                                            <div>
                                                <p className="text-[#6e6e73]">
                                                    Harga
                                                </p>
                                                <p className="mt-0.5 font-semibold text-[#1d1d1f] tabular-nums">
                                                    {formatRupiah(
                                                        product.price,
                                                    )}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[#6e6e73]">
                                                    Stok
                                                </p>
                                                <p className="mt-0.5 font-semibold text-[#1d1d1f] tabular-nums">
                                                    {product.stock}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-[#6e6e73]">
                                                    Terjual
                                                </p>
                                                <p className="mt-0.5 font-semibold text-[#1d1d1f] tabular-nums">
                                                    {product.order_items_count}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden bg-white md:block">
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
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {products.data.map((product) => (
                                            <TableRow key={product.id}>
                                                <TableCell>
                                                    <p className="font-semibold text-[#1d1d1f]">
                                                        {product.name}
                                                    </p>
                                                    <p className="text-xs text-[#6e6e73]">
                                                        {product.slug}
                                                    </p>
                                                </TableCell>
                                                <TableCell>
                                                    <p className="font-medium text-[#1d1d1f]">
                                                        {product.seller.name}
                                                    </p>
                                                    <p className="text-xs text-[#6e6e73]">
                                                        {product.seller.email}
                                                    </p>
                                                </TableCell>
                                                <TableCell>
                                                    {product.category.name}
                                                </TableCell>
                                                <TableCell className="font-semibold text-[#1d1d1f] tabular-nums">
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
            </WorkspacePage>
        </>
    );
}

AdminProductsIndex.layout = {
    breadcrumbs: [{ title: 'Produk', href: '/admin/products' }],
};
