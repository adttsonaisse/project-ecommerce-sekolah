import { Head, router, usePage } from '@inertiajs/react';
import { Search, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
    WorkspaceStatusBadge,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';
import { formatRupiah } from '@/lib/format';

type AdminOrder = {
    id: number;
    code: string;
    status: { code: string; label: string };
    total_price: number;
    payment: {
        status: { code: string; label: string };
        method: { code: string; label: string };
        proof_url: string | null;
        confirmed_at: string | null;
        rejection_reason: string | null;
    };
    items_count: number;
    buyer: { id: number; name: string; email: string };
    items: {
        id: number;
        product_name: string;
        quantity: number;
        subtotal: number;
        status: { code: string; label: string };
        payment: {
            status: { code: string; label: string };
            method: { code: string; label: string };
        };
        seller: { id: number; name: string };
    }[];
    created_at: string | null;
};

type Props = {
    orders: {
        data: AdminOrder[];
        links?: PaginationLinkItem[];
        prev_page_url?: string | null;
        next_page_url?: string | null;
        current_page?: number;
        last_page?: number;
        from: number | null;
        to: number | null;
        total: number;
    };
    filters: { q: string };
};

const formatDate = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              dateStyle: 'medium',
              timeStyle: 'short',
          }).format(new Date(value))
        : '-';

export default function AdminOrdersIndex({ orders, filters }: Props) {
    const { flash } = usePage().props;
    const [q, setQ] = useState(filters.q);

    const submitFilters = (event: React.FormEvent) => {
        event.preventDefault();
        router.get('/admin/orders', q ? { q } : {}, {
            preserveState: true,
            replace: true,
        });
    };

    return (
        <>
            <Head title="Pesanan Admin" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Pesanan Online"
                    description={`Pantau transaksi pembeli, status pembayaran tunai, dan pemenuhan penjual (${orders.total} pesanan).`}
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                <WorkspaceFilterBar onSubmit={submitFilters}>
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                        <div className="relative">
                            <Label htmlFor="search-orders" className="sr-only">
                                Cari pesanan
                            </Label>
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#6e6e73]"
                                aria-hidden="true"
                            />
                            <Input
                                id="search-orders"
                                value={q}
                                onChange={(event) => setQ(event.target.value)}
                                placeholder="Cari kode pesanan, nama pembeli, email, atau produk..."
                                className="pl-10"
                            />
                        </div>
                        <div className="flex gap-2">
                            <Button
                                type="submit"
                                className="flex-1 sm:flex-none"
                            >
                                Terapkan
                            </Button>
                            {filters.q && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setQ('');
                                        router.get('/admin/orders');
                                    }}
                                >
                                    Reset
                                </Button>
                            )}
                        </div>
                    </div>
                </WorkspaceFilterBar>

                <WorkspaceSection
                    title="Daftar Pesanan"
                    description={`${orders.from ?? 0} sampai ${orders.to ?? 0} dari ${orders.total} pesanan`}
                    noPadding
                >
                    {orders.data.length === 0 ? (
                        <div className="p-4 sm:p-5">
                            <WorkspaceEmptyState
                                icon={ShoppingCart}
                                title="Belum ada pesanan yang cocok"
                                description="Pesanan yang masuk dari pembeli akan tampil di daftar ini."
                            />
                        </div>
                    ) : (
                        <>
                            {/* Mobile & Tablet Cards */}
                            <div className="divide-y divide-[#d2d2d7]/60 bg-white xl:hidden">
                                {orders.data.map((order) => (
                                    <div
                                        key={order.id}
                                        className="space-y-3 p-4"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div>
                                                <p className="font-heading font-semibold text-[#1d1d1f]">
                                                    {order.code}
                                                </p>
                                                <p className="mt-0.5 text-xs text-[#6e6e73]">
                                                    {order.buyer.name} ·{' '}
                                                    {formatDate(
                                                        order.created_at,
                                                    )}
                                                </p>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                <WorkspaceStatusBadge
                                                    status={
                                                        order.payment.status
                                                            .code
                                                    }
                                                    label={
                                                        order.payment.status
                                                            .label
                                                    }
                                                />
                                                <WorkspaceStatusBadge
                                                    status={order.status.code}
                                                    label={order.status.label}
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-1 rounded-[8px] bg-[#f5f5f7] p-3 text-xs text-[#1d1d1f]">
                                            {order.items.map((item) => (
                                                <div
                                                    key={item.id}
                                                    className="flex items-center justify-between gap-2"
                                                >
                                                    <span className="truncate font-medium">
                                                        {item.product_name} x
                                                        {item.quantity} (
                                                        {item.seller.name})
                                                    </span>
                                                    <WorkspaceStatusBadge
                                                        status={
                                                            item.payment.status
                                                                .code
                                                        }
                                                        label={
                                                            item.payment.status
                                                                .label
                                                        }
                                                    />
                                                </div>
                                            ))}
                                            {order.items_count >
                                                order.items.length && (
                                                <p className="text-[#6e6e73]">
                                                    +
                                                    {order.items_count -
                                                        order.items.length}{' '}
                                                    item lainnya
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-[#6e6e73]">
                                                Total (
                                                {order.payment.method.label})
                                            </span>
                                            <span className="font-heading font-semibold text-[#1d1d1f] tabular-nums">
                                                {formatRupiah(
                                                    order.total_price,
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden bg-white xl:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Pesanan</TableHead>
                                            <TableHead>Pembeli</TableHead>
                                            <TableHead>Item</TableHead>
                                            <TableHead>Total</TableHead>
                                            <TableHead>Pembayaran</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Waktu</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {orders.data.map((order) => (
                                            <TableRow key={order.id}>
                                                <TableCell className="font-semibold text-[#1d1d1f]">
                                                    {order.code}
                                                </TableCell>
                                                <TableCell>
                                                    <p className="font-medium text-[#1d1d1f]">
                                                        {order.buyer.name}
                                                    </p>
                                                    <p className="text-xs text-[#6e6e73]">
                                                        {order.buyer.email}
                                                    </p>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="space-y-1">
                                                        {order.items.map(
                                                            (item) => (
                                                                <div
                                                                    key={
                                                                        item.id
                                                                    }
                                                                    className="flex items-center gap-2 text-xs"
                                                                >
                                                                    <span className="font-medium text-[#1d1d1f]">
                                                                        {
                                                                            item.product_name
                                                                        }{' '}
                                                                        x
                                                                        {
                                                                            item.quantity
                                                                        }
                                                                    </span>
                                                                    <span className="text-[#6e6e73]">
                                                                        (
                                                                        {
                                                                            item
                                                                                .seller
                                                                                .name
                                                                        }
                                                                        )
                                                                    </span>
                                                                    <WorkspaceStatusBadge
                                                                        status={
                                                                            item
                                                                                .payment
                                                                                .status
                                                                                .code
                                                                        }
                                                                        label={
                                                                            item
                                                                                .payment
                                                                                .status
                                                                                .label
                                                                        }
                                                                    />
                                                                </div>
                                                            ),
                                                        )}
                                                        {order.items_count >
                                                            order.items
                                                                .length && (
                                                            <p className="text-xs text-[#6e6e73]">
                                                                +
                                                                {order.items_count -
                                                                    order.items
                                                                        .length}{' '}
                                                                item lainnya
                                                            </p>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-semibold text-[#1d1d1f] tabular-nums">
                                                    {formatRupiah(
                                                        order.total_price,
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="space-y-1">
                                                        <WorkspaceStatusBadge
                                                            status={
                                                                order.payment
                                                                    .status.code
                                                            }
                                                            label={
                                                                order.payment
                                                                    .status
                                                                    .label
                                                            }
                                                        />
                                                        <p className="text-xs text-[#6e6e73]">
                                                            {
                                                                order.payment
                                                                    .method
                                                                    .label
                                                            }
                                                        </p>
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <WorkspaceStatusBadge
                                                        status={
                                                            order.status.code
                                                        }
                                                        label={
                                                            order.status.label
                                                        }
                                                    />
                                                </TableCell>
                                                <TableCell className="text-[#6e6e73]">
                                                    {formatDate(
                                                        order.created_at,
                                                    )}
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
                    links={orders.links}
                    prevUrl={orders.prev_page_url}
                    nextUrl={orders.next_page_url}
                    currentPage={orders.current_page}
                    lastPage={orders.last_page}
                    from={orders.from}
                    to={orders.to}
                    total={orders.total}
                    itemLabel="pesanan"
                />
            </WorkspacePage>
        </>
    );
}

AdminOrdersIndex.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: '/admin/orders' }],
};
