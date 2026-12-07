import { Head, router } from '@inertiajs/react';
import { ArrowUpDown, Package, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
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
    WorkspaceHeader,
    WorkspaceHeaderLinkButton,
    WorkspacePage,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import { cn } from '@/lib/utils';
import { index as sellerConsignmentsIndex } from '@/routes/seller/consignments';
import { create as sellerProductsCreate } from '@/routes/seller/products';

type ConsignmentStatus =
    | 'pending_approval'
    | 'approved'
    | 'received'
    | 'completed'
    | 'rejected'
    | 'cancelled';

type Props = {
    consignments: {
        id: number;
        product_name: string;
        up_jurusan_name: string;
        requested_quantity: number;
        received_quantity: number;
        sold_quantity: number;
        commission_rate: number;
        seller_earnings: number;
        paid_amount: number;
        unpaid_amount: number;
        status: { code: ConsignmentStatus; label: string };
    }[];
};

const formatRupiah = (value: number) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(value);

type SortKey = 'product' | 'up_jurusan' | 'unpaid_amount' | 'status';
type SortOrder = 'asc' | 'desc';

export default function SellerConsignments({ consignments }: Props) {
    const [q, setQ] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [isFiltering, setIsFiltering] = useState(false);
    const [sortKey, setSortKey] = useState<SortKey | null>(null);
    const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
    const [currentPage, setCurrentPage] = useState(1);
    const perPage = 10;

    const handleSort = (key: SortKey) => {
        if (sortKey === key) {
            setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
        } else {
            setSortKey(key);
            setSortOrder('asc');
        }
    };

    const submitFilters = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsFiltering(true);
        setCurrentPage(1);
        router.get(
            sellerConsignmentsIndex(),
            Object.fromEntries(
                Object.entries({
                    q: q || undefined,
                    status: statusFilter === 'all' ? undefined : statusFilter,
                }).filter(([, v]) => v !== undefined && v !== ''),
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
        setStatusFilter('all');
        setIsFiltering(true);
        setCurrentPage(1);
        router.get(sellerConsignmentsIndex().url, undefined, {
            preserveState: true,
            replace: true,
            onFinish: () => setIsFiltering(false),
        });
    };

    const filteredAndSorted = useMemo(() => {
        let data = [...consignments];

        if (q.trim()) {
            const needle = q.trim().toLowerCase();
            data = data.filter(
                (item) =>
                    item.product_name.toLowerCase().includes(needle) ||
                    item.up_jurusan_name.toLowerCase().includes(needle),
            );
        }

        if (statusFilter !== 'all') {
            data = data.filter((item) => item.status.code === statusFilter);
        }

        if (sortKey) {
            data.sort((a, b) => {
                let aVal: string | number = '';
                let bVal: string | number = '';

                switch (sortKey) {
                    case 'product':
                        aVal = a.product_name.toLowerCase();
                        bVal = b.product_name.toLowerCase();
                        break;
                    case 'up_jurusan':
                        aVal = a.up_jurusan_name.toLowerCase();
                        bVal = b.up_jurusan_name.toLowerCase();
                        break;
                    case 'unpaid_amount':
                        aVal = a.unpaid_amount;
                        bVal = b.unpaid_amount;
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
        }

        return data;
    }, [consignments, q, statusFilter, sortKey, sortOrder]);

    const totalPages = Math.max(
        1,
        Math.ceil(filteredAndSorted.length / perPage),
    );
    const safeCurrentPage = Math.min(currentPage, totalPages);

    const paginatedData = useMemo(() => {
        const start = (safeCurrentPage - 1) * perPage;

        return filteredAndSorted.slice(start, start + perPage);
    }, [filteredAndSorted, safeCurrentPage]);

    const isEmpty = !isFiltering && filteredAndSorted.length === 0;
    const showPagination = totalPages > 1;

    return (
        <WorkspacePage>
            <Head title="Titip Barang" />

            <WorkspaceHeader
                title="Titip Barang UP Jurusan"
                description="Pantau status produk yang dijual melalui UP Jurusan."
                badge={
                    <WorkspaceStatusBadge
                        tone="info"
                        label={`${consignments.length} titipan`}
                    />
                }
                actions={
                    <WorkspaceHeaderLinkButton href={sellerProductsCreate()}>
                        <Plus className="size-4" />
                        Tambah Produk Titipan
                    </WorkspaceHeaderLinkButton>
                }
            />

            <WorkspaceFilterBar onSubmit={submitFilters}>
                <div className="grid w-full gap-3 md:grid-cols-[1fr_12rem_auto]">
                    <div className="relative">
                        <Search
                            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6e6e73]"
                            aria-hidden="true"
                        />
                        <Input
                            value={q}
                            onChange={(event) => setQ(event.target.value)}
                            placeholder="Cari produk atau UP Jurusan"
                            aria-label="Cari titipan"
                            className="pl-9"
                        />
                    </div>
                    <Select
                        value={statusFilter}
                        onValueChange={setStatusFilter}
                    >
                        <SelectTrigger
                            aria-label="Filter status titipan"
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
                                <SelectItem value="pending_approval">
                                    Menunggu persetujuan
                                </SelectItem>
                                <SelectItem value="approved">
                                    Disetujui
                                </SelectItem>
                                <SelectItem value="received">
                                    Diterima
                                </SelectItem>
                                <SelectItem value="completed">
                                    Selesai
                                </SelectItem>
                                <SelectItem value="rejected">
                                    Ditolak
                                </SelectItem>
                                <SelectItem value="cancelled">
                                    Dibatalkan
                                </SelectItem>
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
                title="Daftar Titipan"
                description={
                    filteredAndSorted.length === 0
                        ? 'Belum ada produk titipan'
                        : `${filteredAndSorted.length} produk titipan - pantau stok diterima, terjual, dan saldo`
                }
                noPadding
            >
                <div className="hidden overflow-x-auto bg-white md:block">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="px-5">
                                    <button
                                        type="button"
                                        onClick={() => handleSort('product')}
                                        className="inline-flex items-center gap-1.5 font-semibold text-[#1d1d1f] hover:text-[#0071e3]"
                                    >
                                        Produk
                                        <ArrowUpDown
                                            className={cn(
                                                'size-3.5 shrink-0',
                                                sortKey === 'product'
                                                    ? 'text-[#0071e3]'
                                                    : 'text-[#6e6e73]',
                                            )}
                                        />
                                    </button>
                                </TableHead>
                                <TableHead className="px-5">
                                    <button
                                        type="button"
                                        onClick={() => handleSort('up_jurusan')}
                                        className="inline-flex items-center gap-1.5 font-semibold text-[#1d1d1f] hover:text-[#0071e3]"
                                    >
                                        UP Jurusan
                                        <ArrowUpDown
                                            className={cn(
                                                'size-3.5 shrink-0',
                                                sortKey === 'up_jurusan'
                                                    ? 'text-[#0071e3]'
                                                    : 'text-[#6e6e73]',
                                            )}
                                        />
                                    </button>
                                </TableHead>
                                <TableHead className="px-5">Request</TableHead>
                                <TableHead className="px-5">Diterima</TableHead>
                                <TableHead className="px-5">Terjual</TableHead>
                                <TableHead className="px-5">Komisi</TableHead>
                                <TableHead className="px-5">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleSort('unpaid_amount')
                                        }
                                        className="inline-flex items-center gap-1.5 font-semibold text-[#1d1d1f] hover:text-[#0071e3]"
                                    >
                                        Saldo Belum Dibayar
                                        <ArrowUpDown
                                            className={cn(
                                                'size-3.5 shrink-0',
                                                sortKey === 'unpaid_amount'
                                                    ? 'text-[#0071e3]'
                                                    : 'text-[#6e6e73]',
                                            )}
                                        />
                                    </button>
                                </TableHead>
                                <TableHead className="px-5">
                                    <button
                                        type="button"
                                        onClick={() => handleSort('status')}
                                        className="inline-flex items-center gap-1.5 font-semibold text-[#1d1d1f] hover:text-[#0071e3]"
                                    >
                                        Status
                                        <ArrowUpDown
                                            className={cn(
                                                'size-3.5 shrink-0',
                                                sortKey === 'status'
                                                    ? 'text-[#0071e3]'
                                                    : 'text-[#6e6e73]',
                                            )}
                                        />
                                    </button>
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isFiltering ? (
                                Array.from({ length: 5 }).map((_, idx) => (
                                    <TableRow key={`skeleton-${idx}`}>
                                        <TableCell className="px-5" colSpan={8}>
                                            <Skeleton className="h-5 w-full rounded" />
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : isEmpty ? (
                                <TableRow>
                                    <TableCell colSpan={8} className="p-0">
                                        <WorkspaceEmptyState
                                            icon={
                                                <Package className="size-5" />
                                            }
                                            title="Belum ada titipan"
                                            description="Belum ada produk titipan. Tambah produk titipan untuk mulai menjual lewat UP Jurusan."
                                            action={{
                                                label: 'Tambah Produk Titipan',
                                                href: sellerProductsCreate()
                                                    .url,
                                            }}
                                        />
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedData.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell className="min-w-52 px-5 font-semibold text-[#1d1d1f]">
                                            {item.product_name}
                                        </TableCell>
                                        <TableCell className="px-5 text-[#6e6e73]">
                                            {item.up_jurusan_name}
                                        </TableCell>
                                        <TableCell className="px-5 text-[#1d1d1f] tabular-nums">
                                            {item.requested_quantity}
                                        </TableCell>
                                        <TableCell className="px-5 text-[#1d1d1f] tabular-nums">
                                            {item.received_quantity}
                                        </TableCell>
                                        <TableCell className="px-5 text-[#1d1d1f] tabular-nums">
                                            {item.sold_quantity}
                                        </TableCell>
                                        <TableCell className="px-5 text-[#1d1d1f] tabular-nums">
                                            {item.commission_rate}%
                                        </TableCell>
                                        <TableCell className="px-5 font-semibold text-[#1d1d1f] tabular-nums">
                                            {formatRupiah(item.unpaid_amount)}
                                        </TableCell>
                                        <TableCell className="px-5">
                                            <WorkspaceStatusBadge
                                                status={item.status.code}
                                                label={item.status.label}
                                            />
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
                            title="Belum ada titipan"
                            description="Belum ada produk titipan. Tambah produk titipan untuk mulai menjual lewat UP Jurusan."
                            action={{
                                label: 'Tambah Produk Titipan',
                                href: sellerProductsCreate().url,
                            }}
                        />
                    ) : (
                        paginatedData.map((item) => (
                            <div
                                key={`mobile-${item.id}`}
                                className="space-y-3 p-4"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-semibold text-[#1d1d1f]">
                                            {item.product_name}
                                        </p>
                                        <p className="mt-0.5 text-xs text-[#6e6e73]">
                                            {item.up_jurusan_name}
                                        </p>
                                    </div>
                                    <WorkspaceStatusBadge
                                        status={item.status.code}
                                        label={item.status.label}
                                    />
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                                    <div className="rounded-[8px] bg-[#f5f5f7] p-2">
                                        <span className="block text-[#6e6e73]">
                                            Request
                                        </span>
                                        <span className="mt-0.5 block font-semibold text-[#1d1d1f] tabular-nums">
                                            {item.requested_quantity}
                                        </span>
                                    </div>
                                    <div className="rounded-[8px] bg-[#f5f5f7] p-2">
                                        <span className="block text-[#6e6e73]">
                                            Diterima
                                        </span>
                                        <span className="mt-0.5 block font-semibold text-[#1d1d1f] tabular-nums">
                                            {item.received_quantity}
                                        </span>
                                    </div>
                                    <div className="rounded-[8px] bg-[#f5f5f7] p-2">
                                        <span className="block text-[#6e6e73]">
                                            Terjual
                                        </span>
                                        <span className="mt-0.5 block font-semibold text-[#1d1d1f] tabular-nums">
                                            {item.sold_quantity}
                                        </span>
                                    </div>
                                </div>
                                <div className="flex items-center justify-between text-xs text-[#6e6e73]">
                                    <span>Komisi {item.commission_rate}%</span>
                                    <span className="font-semibold text-[#1d1d1f] tabular-nums">
                                        Belum dibayar:{' '}
                                        {formatRupiah(item.unpaid_amount)}
                                    </span>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {showPagination && (
                    <div className="flex items-center justify-between border-t border-[#d2d2d7]/60 px-5 py-3">
                        <span className="text-xs font-medium text-[#6e6e73] tabular-nums">
                            Halaman {safeCurrentPage} dari {totalPages}
                        </span>
                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-11 sm:min-h-9"
                                disabled={safeCurrentPage <= 1}
                                onClick={() =>
                                    setCurrentPage((p) => Math.max(1, p - 1))
                                }
                            >
                                Sebelumnya
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="min-h-11 sm:min-h-9"
                                disabled={safeCurrentPage >= totalPages}
                                onClick={() =>
                                    setCurrentPage((p) =>
                                        Math.min(totalPages, p + 1),
                                    )
                                }
                            >
                                Berikutnya
                            </Button>
                        </div>
                    </div>
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

SellerConsignments.layout = {
    breadcrumbs: [{ title: 'Titip Barang', href: sellerConsignmentsIndex() }],
};
