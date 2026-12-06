import { Form, Head, Link, usePage } from '@inertiajs/react';
import { Check, Eye, Inbox, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
    AlertDialog,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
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
import { cn } from '@/lib/utils';
import {
    approve as approveConsignment,
    index as consignmentsIndex,
    reject as rejectConsignment,
    show as consignmentShow,
} from '@/routes/admin-jurusan/consignments';

type Props = {
    consignments: {
        data: {
            id: number;
            seller_name: string;
            product_name: string;
            up_jurusan_name: string;
            requested_quantity: number;
            status: { code: string; label: string };
        }[];
        total: number;
        links?: { url: string | null; label: string; active: boolean }[];
    };
};

const filters = [
    { value: 'all', label: 'Semua' },
    { value: 'pending_approval', label: 'Menunggu' },
    { value: 'approved', label: 'Disetujui' },
    { value: 'received', label: 'Diterima' },
    { value: 'completed', label: 'Selesai' },
    { value: 'rejected', label: 'Ditolak' },
] as const;

export default function AdminJurusanConsignments({ consignments }: Props) {
    const { flash } = usePage().props as unknown as {
        flash: { success?: string; error?: string };
    };
    const [q, setQ] = useState('');
    const [status, setStatus] = useState<string>('all');

    const counts = useMemo(() => {
        const c: Record<string, number> = { all: consignments.data.length };
        consignments.data.forEach((i) => {
            c[i.status.code] = (c[i.status.code] ?? 0) + 1;
        });

        return c;
    }, [consignments.data]);

    const filtered = useMemo(() => {
        const needle = q.trim().toLowerCase();

        return consignments.data.filter((item) => {
            const matchStatus = status === 'all' || item.status.code === status;
            const matchSearch =
                !needle ||
                item.product_name.toLowerCase().includes(needle) ||
                item.seller_name.toLowerCase().includes(needle) ||
                item.up_jurusan_name.toLowerCase().includes(needle);

            return matchStatus && matchSearch;
        });
    }, [consignments.data, status, q]);

    return (
        <WorkspacePage>
            <Head title="Permintaan Titip Barang" />

            <WorkspaceHeader
                title="Permintaan Titip Barang"
                description="Setujui barang yang layak masuk UP Jurusan atau tolak sebelum stok tercatat."
                actions={
                    <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-right">
                        <span className="block text-[11px] font-medium tracking-wide text-slate-600 uppercase">
                            Total Request
                        </span>
                        <span className="text-lg font-bold text-slate-900 tabular-nums">
                            {consignments.total}
                        </span>
                    </div>
                }
            />

            <WorkspaceFlashBanner
                success={flash.success}
                error={flash.error}
            />

            <WorkspaceFilterBar>
                <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap gap-1.5">
                        {filters.map((f) => {
                            const active = status === f.value;

                            return (
                                <button
                                    key={f.value}
                                    type="button"
                                    onClick={() => setStatus(f.value)}
                                    className={cn(
                                        'inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors sm:min-h-9',
                                        active
                                            ? 'border-[#0059B8] bg-[#0059B8] text-white'
                                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                                    )}
                                >
                                    <span>{f.label}</span>
                                    <Badge
                                        variant="secondary"
                                        className={cn(
                                            'rounded-full px-1.5 py-0 text-[11px] tabular-nums',
                                            active
                                                ? 'bg-white/20 text-white'
                                                : 'bg-slate-100 text-slate-700',
                                        )}
                                    >
                                        {counts[f.value] ?? 0}
                                    </Badge>
                                </button>
                            );
                        })}
                    </div>

                    <div className="relative w-full lg:max-w-xs">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
                        <Input
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Cari produk, seller, UP..."
                            className="pr-10 pl-9"
                            aria-label="Cari request titip"
                        />
                        {q && (
                            <button
                                type="button"
                                onClick={() => setQ('')}
                                className="absolute top-1/2 right-1 grid size-9 -translate-y-1/2 place-items-center rounded-md text-slate-600 hover:bg-slate-100"
                                aria-label="Hapus pencarian"
                            >
                                <X className="size-4" />
                            </button>
                        )}
                    </div>
                </div>
            </WorkspaceFilterBar>

            <WorkspaceSection noPadding>
                {consignments.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<Inbox className="size-5" />}
                        title="Belum ada request titip barang"
                        description="Request seller akan muncul di sini setelah mereka memilih titip ke UP Jurusan."
                    />
                ) : filtered.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<Search className="size-5" />}
                        title="Tidak ada hasil"
                        description={`Tidak ada request dengan status "${filters.find((f) => f.value === status)?.label}" dan kata kunci "${q}".`}
                        action={{
                            label: 'Reset Filter',
                            onClick: () => {
                                setQ('');
                                setStatus('all');
                            },
                        }}
                    />
                ) : (
                    <>
                        <div className="hidden md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            Produk
                                        </TableHead>
                                        <TableHead className="px-5">
                                            UP Jurusan
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Status
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filtered.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="max-w-xs px-5">
                                                <p className="truncate font-medium text-slate-900">
                                                    {item.product_name}
                                                </p>
                                                <p className="truncate text-xs text-slate-600">
                                                    {item.seller_name} /{' '}
                                                    {item.requested_quantity}{' '}
                                                    item
                                                </p>
                                            </TableCell>
                                            <TableCell className="px-5 text-slate-700">
                                                {item.up_jurusan_name}
                                            </TableCell>
                                            <TableCell className="px-5">
                                                <WorkspaceStatusBadge
                                                    status={item.status.code}
                                                    label={item.status.label}
                                                />
                                            </TableCell>
                                            <TableCell className="px-5 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <Button
                                                        asChild
                                                        size="sm"
                                                        variant="outline"
                                                    >
                                                        <Link
                                                            href={consignmentShow(
                                                                item.id,
                                                            )}
                                                        >
                                                            <Eye className="size-4" />
                                                            Detail
                                                        </Link>
                                                    </Button>
                                                    {item.status.code ===
                                                        'pending_approval' && (
                                                        <>
                                                            <Form
                                                                {...approveConsignment.form(
                                                                    item.id,
                                                                )}
                                                                disableWhileProcessing
                                                            >
                                                                {({
                                                                    processing,
                                                                    errors,
                                                                }) => (
                                                                    <>
                                                                        <input
                                                                            type="hidden"
                                                                            name="commission_rate"
                                                                            value="10"
                                                                        />
                                                                        <Button
                                                                            type="submit"
                                                                            size="sm"
                                                                            disabled={
                                                                                processing
                                                                            }
                                                                            title={
                                                                                errors.commission_rate
                                                                                    ? String(
                                                                                          errors.commission_rate,
                                                                                      )
                                                                                    : 'Setujui dengan komisi standar 10%.'
                                                                            }
                                                                        >
                                                                            <Check className="size-4" />
                                                                            {processing
                                                                                ? 'Memproses...'
                                                                                : 'Setujui'}
                                                                        </Button>
                                                                    </>
                                                                )}
                                                            </Form>
                                                            <RejectConsignmentDialog
                                                                item={item}
                                                            />
                                                        </>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="divide-y divide-slate-200 md:hidden">
                            {filtered.map((item) => (
                                <div key={item.id} className="space-y-3 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate font-semibold text-slate-900">
                                                {item.product_name}
                                            </p>
                                            <p className="truncate text-xs text-slate-600">
                                                {item.seller_name} /{' '}
                                                {item.up_jurusan_name}
                                            </p>
                                            <p className="mt-1 text-xs font-medium text-slate-700 tabular-nums">
                                                {item.requested_quantity} item
                                            </p>
                                        </div>
                                        <WorkspaceStatusBadge
                                            status={item.status.code}
                                            label={item.status.label}
                                        />
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        <Button
                                            asChild
                                            variant="outline"
                                            className="min-h-11 flex-1"
                                        >
                                            <Link
                                                href={consignmentShow(item.id)}
                                            >
                                                <Eye className="size-4" />
                                                Detail
                                            </Link>
                                        </Button>
                                        {item.status.code ===
                                            'pending_approval' && (
                                            <Form
                                                {...approveConsignment.form(
                                                    item.id,
                                                )}
                                                disableWhileProcessing
                                                className="flex-1"
                                            >
                                                {({ processing, errors }) => (
                                                    <>
                                                        <input
                                                            type="hidden"
                                                            name="commission_rate"
                                                            value="10"
                                                        />
                                                        <Button
                                                            type="submit"
                                                            className="min-h-11 w-full"
                                                            disabled={
                                                                processing
                                                            }
                                                            title={
                                                                errors.commission_rate
                                                                    ? String(
                                                                          errors.commission_rate,
                                                                      )
                                                                    : 'Setujui dengan komisi standar 10%.'
                                                            }
                                                        >
                                                            <Check className="size-4" />
                                                            Setujui
                                                        </Button>
                                                    </>
                                                )}
                                            </Form>
                                        )}
                                    </div>
                                    {item.status.code ===
                                        'pending_approval' && (
                                        <div className="flex justify-end">
                                            <RejectConsignmentDialog
                                                item={item}
                                                fullWidth
                                            />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {consignments.links && consignments.links.length > 3 && (
                    <WorkspacePagination
                        links={consignments.links}
                        itemLabel="permintaan"
                    />
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

function RejectConsignmentDialog({
    item,
    fullWidth = false,
}: {
    item: Props['consignments']['data'][number];
    fullWidth?: boolean;
}) {
    const [reason, setReason] = useState('');

    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    type="button"
                    size={fullWidth ? 'default' : 'sm'}
                    variant="outline"
                    className={cn(fullWidth && 'min-h-11 w-full')}
                >
                    <X className="size-4" />
                    Tolak
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="bg-white">
                <AlertDialogHeader>
                    <AlertDialogTitle>Tolak permintaan titip?</AlertDialogTitle>
                    <AlertDialogDescription>
                        <span className="font-medium text-slate-900">
                            {item.product_name}
                        </span>{' '}
                        dari {item.seller_name} akan ditolak dan status produk
                        seller ikut diperbarui. Tulis alasan yang jelas agar
                        seller bisa memperbaiki.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <Form
                    {...rejectConsignment.form(item.id)}
                    disableWhileProcessing
                    className="space-y-4"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="space-y-2">
                                <Textarea
                                    name="rejection_reason"
                                    required
                                    maxLength={1000}
                                    placeholder="Contoh: Foto kurang jelas, deskripsi tidak sesuai, stok tidak mencukupi..."
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    aria-invalid={Boolean(
                                        errors.rejection_reason,
                                    )}
                                    className="min-h-28"
                                />
                                <div className="flex items-center justify-between">
                                    <p className="text-xs text-rose-700">
                                        {errors.rejection_reason}
                                    </p>
                                    <span
                                        className={cn(
                                            'text-xs tabular-nums',
                                            reason.length > 900
                                                ? 'text-amber-700'
                                                : 'text-slate-600',
                                        )}
                                    >
                                        {reason.length}/1000
                                    </span>
                                </div>
                            </div>
                            <AlertDialogFooter>
                                <AlertDialogCancel asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={processing}
                                    >
                                        Batal
                                    </Button>
                                </AlertDialogCancel>
                                <Button
                                    type="submit"
                                    variant="destructive"
                                    disabled={processing || !reason.trim()}
                                >
                                    {processing
                                        ? 'Memproses...'
                                        : 'Tolak Permintaan'}
                                </Button>
                            </AlertDialogFooter>
                        </>
                    )}
                </Form>
            </AlertDialogContent>
        </AlertDialog>
    );
}

AdminJurusanConsignments.layout = {
    breadcrumbs: [{ title: 'Titipan', href: consignmentsIndex() }],
};
