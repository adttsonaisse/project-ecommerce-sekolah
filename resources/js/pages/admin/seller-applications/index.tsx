import { Form, Head, usePage } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Store, XCircle } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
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
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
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
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';

type SellerApplication = {
    id: number;
    store_name: string;
    phone: string;
    product_plan: string;
    reason: string | null;
    approval_blocker: string | null;
    user: { name: string; email: string };
    created_at: string | null;
};

type Props = {
    sellerApplications: {
        data: SellerApplication[];
        links?: PaginationLinkItem[];
        prev_page_url?: string | null;
        next_page_url?: string | null;
        current_page?: number;
        last_page?: number;
        from?: number | null;
        to?: number | null;
        total: number;
    };
};

const formatDate = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(
              new Date(value),
          )
        : '-';

export default function AdminSellerApplicationsIndex({
    sellerApplications,
}: Props) {
    const { flash, errors } = usePage().props as {
        flash: { success?: string; error?: string };
        errors: Record<string, string | undefined>;
    };

    return (
        <>
            <Head title="Pengajuan Penjual" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Pengajuan Penjual"
                    badge={
                        <WorkspaceStatusBadge
                            tone={
                                sellerApplications.total > 0
                                    ? 'warning'
                                    : 'success'
                            }
                            label={`${sellerApplications.total} pengajuan`}
                        />
                    }
                    description="Tinjau pendaftaran pembeli yang ingin membuka toko di EduCart."
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error ?? errors.application}
                />

                <WorkspaceSection
                    title="Daftar Pengajuan"
                    description="Setujui pemohon dengan rencana produk yang jelas, atau tolak beserta alasannya."
                    noPadding
                >
                    {sellerApplications.data.length === 0 ? (
                        <div className="p-4 sm:p-5">
                            <WorkspaceEmptyState
                                icon={Store}
                                title="Tidak ada pengajuan penjual"
                                description="Semua pengajuan pembukaan toko sudah selesai ditinjau."
                            />
                        </div>
                    ) : (
                        <>
                            {/* Mobile & Tablet Cards */}
                            <div className="divide-y divide-[#d2d2d7]/60 bg-white lg:hidden">
                                {sellerApplications.data.map((application) => (
                                    <div
                                        key={application.id}
                                        className="space-y-3 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="font-heading font-semibold text-[#1d1d1f]">
                                                    {application.store_name}
                                                </p>
                                                <p className="mt-0.5 text-xs text-[#6e6e73]">
                                                    {application.user.name} ·{' '}
                                                    {application.phone}
                                                </p>
                                            </div>
                                            <span className="shrink-0 text-xs font-medium text-[#6e6e73]">
                                                {formatDate(
                                                    application.created_at,
                                                )}
                                            </span>
                                        </div>

                                        <div className="rounded-[8px] bg-[#f5f5f7] p-3 text-sm text-[#1d1d1f]/85">
                                            <p>{application.product_plan}</p>
                                            {application.reason && (
                                                <p className="mt-1.5 text-xs text-[#6e6e73]">
                                                    Catatan:{' '}
                                                    {application.reason}
                                                </p>
                                            )}
                                        </div>

                                        {application.approval_blocker && (
                                            <div className="flex items-start gap-2 rounded-[8px] border-l-4 border-l-[#ff9500] bg-[#ff9500]/10 px-3 py-2 text-xs text-[#9a5500]">
                                                <AlertTriangle
                                                    className="mt-0.5 size-3.5 shrink-0"
                                                    aria-hidden="true"
                                                />
                                                <span>
                                                    {
                                                        application.approval_blocker
                                                    }
                                                </span>
                                            </div>
                                        )}

                                        <div className="grid grid-cols-2 gap-2">
                                            <ApproveButton
                                                applicationId={application.id}
                                                blocker={
                                                    application.approval_blocker
                                                }
                                                fullWidth
                                            />
                                            <RejectApplicationDialog
                                                application={application}
                                                fullWidth
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden bg-white lg:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Pemohon</TableHead>
                                            <TableHead>Toko</TableHead>
                                            <TableHead>
                                                Rencana Produk
                                            </TableHead>
                                            <TableHead>Tanggal</TableHead>
                                            <TableHead className="text-right">
                                                Aksi
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {sellerApplications.data.map(
                                            (application) => (
                                                <TableRow key={application.id}>
                                                    <TableCell>
                                                        <p className="font-semibold text-[#1d1d1f]">
                                                            {
                                                                application.user
                                                                    .name
                                                            }
                                                        </p>
                                                        <p className="text-xs text-[#6e6e73]">
                                                            {
                                                                application.user
                                                                    .email
                                                            }
                                                        </p>
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="font-semibold text-[#1d1d1f]">
                                                            {
                                                                application.store_name
                                                            }
                                                        </p>
                                                        <p className="text-xs text-[#6e6e73]">
                                                            {application.phone}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell className="max-w-sm whitespace-normal text-[#1d1d1f]/85">
                                                        {
                                                            application.product_plan
                                                        }
                                                        {application.reason && (
                                                            <p className="mt-1 text-xs text-[#6e6e73]">
                                                                Catatan:{' '}
                                                                {
                                                                    application.reason
                                                                }
                                                            </p>
                                                        )}
                                                        {application.approval_blocker && (
                                                            <p className="mt-1.5 inline-flex items-start gap-1.5 rounded-[8px] border-l-4 border-l-[#ff9500] bg-[#ff9500]/10 px-2.5 py-1 text-xs font-medium text-[#9a5500]">
                                                                <AlertTriangle
                                                                    className="mt-0.5 size-3.5 shrink-0"
                                                                    aria-hidden="true"
                                                                />
                                                                <span>
                                                                    {
                                                                        application.approval_blocker
                                                                    }
                                                                </span>
                                                            </p>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-[#6e6e73]">
                                                        {formatDate(
                                                            application.created_at,
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex justify-end gap-2">
                                                            <ApproveButton
                                                                applicationId={
                                                                    application.id
                                                                }
                                                                blocker={
                                                                    application.approval_blocker
                                                                }
                                                            />
                                                            <RejectApplicationDialog
                                                                application={
                                                                    application
                                                                }
                                                            />
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ),
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </>
                    )}
                </WorkspaceSection>

                <WorkspacePagination
                    links={sellerApplications.links}
                    prevUrl={sellerApplications.prev_page_url}
                    nextUrl={sellerApplications.next_page_url}
                    currentPage={sellerApplications.current_page}
                    lastPage={sellerApplications.last_page}
                    from={sellerApplications.from}
                    to={sellerApplications.to}
                    total={sellerApplications.total}
                    itemLabel="pengajuan"
                />
            </WorkspacePage>
        </>
    );
}

function ApproveButton({
    applicationId,
    blocker,
    fullWidth = false,
}: {
    applicationId: number;
    blocker: string | null;
    fullWidth?: boolean;
}) {
    return (
        <Form
            action={`/admin/seller-applications/${applicationId}/approve`}
            method="post"
            disableWhileProcessing
            options={{ preserveScroll: true }}
            className={fullWidth ? 'w-full' : undefined}
        >
            {({ processing }) => (
                <Button
                    type="submit"
                    size="sm"
                    disabled={processing || blocker !== null}
                    title={blocker ?? undefined}
                    className={`rounded-[980px] bg-[#34c759] text-white hover:opacity-88 ${fullWidth ? 'w-full' : ''}`}
                >
                    {processing ? (
                        <Spinner />
                    ) : (
                        <CheckCircle2 className="size-4" aria-hidden="true" />
                    )}
                    Setujui
                </Button>
            )}
        </Form>
    );
}

function RejectApplicationDialog({
    application,
    fullWidth = false,
}: {
    application: SellerApplication;
    fullWidth?: boolean;
}) {
    const [reason, setReason] = useState('');

    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={`rounded-[980px] border-[#ff3b30]/35 bg-white text-[#c92a22] hover:bg-[#ff3b30]/10 ${fullWidth ? 'w-full' : ''}`}
                >
                    <XCircle className="size-4" aria-hidden="true" />
                    Tolak
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent className="rounded-[12px] bg-white">
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        Tolak pengajuan penjual?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        Pengajuan toko{' '}
                        <span className="font-semibold text-[#1d1d1f]">
                            {application.store_name}
                        </span>{' '}
                        dari {application.user.name} akan ditolak dan pemohon
                        menerima alasan penolakan ini.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <Form
                    action={`/admin/seller-applications/${application.id}/reject`}
                    method="post"
                    disableWhileProcessing
                    className="space-y-4"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="space-y-1.5">
                                <Label htmlFor={`reject-app-${application.id}`}>
                                    Alasan penolakan
                                </Label>
                                <Textarea
                                    id={`reject-app-${application.id}`}
                                    name="rejection_reason"
                                    required
                                    maxLength={1000}
                                    placeholder="Contoh: Data toko belum lengkap atau rencana produk kurang jelas..."
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    aria-invalid={Boolean(
                                        errors.rejection_reason,
                                    )}
                                    className="min-h-28"
                                />
                                <div className="flex items-center justify-between">
                                    <InputError
                                        message={errors.rejection_reason}
                                    />
                                    <span
                                        className={`text-xs tabular-nums ${reason.length > 900 ? 'text-[#9a5500]' : 'text-[#6e6e73]'}`}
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
                                    {processing && <Spinner />}
                                    {processing
                                        ? 'Memproses...'
                                        : 'Tolak Pengajuan'}
                                </Button>
                            </AlertDialogFooter>
                        </>
                    )}
                </Form>
            </AlertDialogContent>
        </AlertDialog>
    );
}

AdminSellerApplicationsIndex.layout = {
    breadcrumbs: [
        { title: 'Pengajuan Penjual', href: '/admin/seller-applications' },
    ],
};
