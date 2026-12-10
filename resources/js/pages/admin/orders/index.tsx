import { Head, router, usePage } from '@inertiajs/react';
import { ChevronRight, Download, Search, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { OrderDetailDrawer } from '@/components/admin/order-detail-drawer';
import type { AdminOrder } from '@/components/admin/order-detail-drawer';
import {
    EXCEL_OR_CSV,
    ExportDialog,
    downloadFile,
} from '@/components/export-dialog';
import type { ExportSection } from '@/components/export-dialog';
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
import { exportMethod as exportOrders } from '@/routes/admin/orders';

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
    refundQueue: {
        id: number;
        order_id: number;
        code: string;
        product: string;
        buyer: string;
        amount: number;
    }[];
    filters: { q: string };
};

const formatDate = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', {
              dateStyle: 'medium',
              timeStyle: 'short',
          }).format(new Date(value))
        : '-';

const EXPORT_SECTIONS: ExportSection[] = [
    {
        key: 'period',
        label: 'Periode',
        type: 'pill',
        initial: 'month',
        options: [
            { value: 'today', label: 'Hari ini' },
            { value: 'month', label: 'Bulan ini' },
            { value: 'all', label: 'Semua waktu' },
        ],
    },
    {
        key: 'statuses',
        label: 'Status',
        type: 'check',
        options: [
            { value: 'open', label: 'Berjalan' },
            { value: 'partially_paid', label: 'Sebagian dibayar' },
            { value: 'paid', label: 'Lunas' },
            { value: 'partially_completed', label: 'Sebagian selesai' },
            { value: 'completed', label: 'Selesai' },
            { value: 'cancelled', label: 'Dibatalkan' },
        ],
    },
    {
        key: 'rows',
        label: 'Satu baris per',
        type: 'choice',
        options: [
            { value: 'order', label: 'Pesanan', description: 'Ringkas' },
            {
                value: 'item',
                label: 'Barang',
                description: 'Rinci per produk',
            },
        ],
    },
    EXCEL_OR_CSV,
];

export default function AdminOrdersIndex({
    orders,
    refundQueue,
    filters,
}: Props) {
    const { flash } = usePage().props;
    const [q, setQ] = useState(filters.q);
    const [exportOpen, setExportOpen] = useState(false);
    const [detailId, setDetailId] = useState<number>();
    const [detailOpen, setDetailOpen] = useState(false);
    const detail = orders.data.find((order) => order.id === detailId);
    const showDetail = (order: AdminOrder) => {
        setDetailId(order.id);
        setDetailOpen(true);
    };

    const openRefund = ({ order_id, code }: Props['refundQueue'][number]) => {
        setDetailId(order_id);

        if (orders.data.some((order) => order.id === order_id)) {
            setDetailOpen(true);

            return;
        }

        // The order is on another page, so look it up first.
        setQ(code);
        router.get(
            '/admin/orders',
            { q: code },
            { preserveState: true, onSuccess: () => setDetailOpen(true) },
        );
    };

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

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                {refundQueue.length > 0 && (
                    <WorkspaceSection
                        title="Uang kembali perlu keputusan"
                        description="Pembeli dan penjual belum sepakat."
                    >
                        <ul className="flex flex-col gap-2.5">
                            {refundQueue.map((refund) => (
                                <li
                                    key={refund.id}
                                    className="flex items-center gap-3 rounded-[20px] bg-canvas px-4 py-3"
                                >
                                    <span className="min-w-0 flex-1">
                                        <span className="block truncate text-[13px] font-bold text-ink">
                                            {refund.buyer} · {refund.product}
                                        </span>
                                        <span className="block truncate text-xs font-medium text-subtle tabular-nums">
                                            {refund.code} ·{' '}
                                            {formatRupiah(refund.amount)}
                                        </span>
                                    </span>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => openRefund(refund)}
                                    >
                                        Periksa
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    </WorkspaceSection>
                )}

                <WorkspaceFilterBar onSubmit={submitFilters}>
                    <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
                        <div className="relative">
                            <Label htmlFor="search-orders" className="sr-only">
                                Cari pesanan
                            </Label>
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle"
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
                            <div className="divide-y divide-line/60 bg-canvas xl:hidden">
                                {orders.data.map((order) => (
                                    <div
                                        key={order.id}
                                        className="space-y-3 p-4"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        showDetail(order)
                                                    }
                                                    className="inline-flex items-center gap-1 rounded-md text-left font-heading font-extrabold text-ink outline-none hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/35"
                                                >
                                                    {order.code}
                                                    <ChevronRight
                                                        className="size-4"
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                                <p className="mt-0.5 text-xs text-subtle">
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

                                        <div className="space-y-1 rounded-[16px] bg-white p-3 text-xs text-ink">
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
                                                <p className="text-subtle">
                                                    +
                                                    {order.items_count -
                                                        order.items.length}{' '}
                                                    item lainnya
                                                </p>
                                            )}
                                        </div>

                                        <div className="flex items-center justify-between text-sm">
                                            <span className="text-subtle">
                                                Total (
                                                {order.payment.method.label})
                                            </span>
                                            <span className="font-heading font-extrabold text-ink tabular-nums">
                                                {formatRupiah(
                                                    order.total_price,
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden bg-canvas xl:block">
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
                                                <TableCell className="font-semibold text-ink">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            showDetail(order)
                                                        }
                                                        className="rounded-md text-left font-semibold outline-none hover:text-brand focus-visible:ring-2 focus-visible:ring-brand/35"
                                                    >
                                                        {order.code}
                                                    </button>
                                                </TableCell>
                                                <TableCell>
                                                    <p className="font-medium text-ink">
                                                        {order.buyer.name}
                                                    </p>
                                                    <p className="text-xs text-subtle">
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
                                                                    <span className="font-medium text-ink">
                                                                        {
                                                                            item.product_name
                                                                        }{' '}
                                                                        x
                                                                        {
                                                                            item.quantity
                                                                        }
                                                                    </span>
                                                                    <span className="text-subtle">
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
                                                            <p className="text-xs text-subtle">
                                                                +
                                                                {order.items_count -
                                                                    order.items
                                                                        .length}{' '}
                                                                item lainnya
                                                            </p>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="font-semibold text-ink tabular-nums">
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
                                                        <p className="text-xs text-subtle">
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
                                                <TableCell className="text-subtle">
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

                <OrderDetailDrawer
                    order={detail}
                    open={detailOpen}
                    onOpenChange={setDetailOpen}
                />
                <ExportDialog
                    open={exportOpen}
                    onOpenChange={setExportOpen}
                    title="Ekspor pesanan"
                    description="Semua pesanan online di SmeCart"
                    sections={EXPORT_SECTIONS}
                    submitLabel="Ekspor pesanan"
                    onExport={(values) =>
                        downloadFile(
                            exportOrders.url({
                                query: {
                                    period: values.period[0],
                                    statuses: values.statuses,
                                    rows: values.rows[0],
                                    format: values.format[0],
                                },
                            }),
                        )
                    }
                />
            </WorkspacePage>
        </>
    );
}

AdminOrdersIndex.layout = {
    breadcrumbs: [{ title: 'Pesanan', href: '/admin/orders' }],
};
