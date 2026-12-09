import { Form, Head, usePage } from '@inertiajs/react';
import { AlertTriangle, CheckCircle2, Store, XCircle } from 'lucide-react';
import { ReasonFormDialog } from '@/components/reason-form-dialog';
import { Button } from '@/components/ui/button';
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
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import type { PaginationLinkItem } from '@/components/workspace';
import { reject as rejectApplication } from '@/routes/admin/seller-applications';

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
                    description="Tinjau pendaftaran pembeli yang ingin membuka toko di SmeCart."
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
                            <div className="divide-y divide-line/60 bg-canvas lg:hidden">
                                {sellerApplications.data.map((application) => (
                                    <div
                                        key={application.id}
                                        className="space-y-3 p-4"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="font-heading font-extrabold text-ink">
                                                    {application.store_name}
                                                </p>
                                                <p className="mt-0.5 text-xs text-subtle">
                                                    {application.user.name} ·{' '}
                                                    {application.phone}
                                                </p>
                                            </div>
                                            <span className="shrink-0 text-xs font-medium text-subtle">
                                                {formatDate(
                                                    application.created_at,
                                                )}
                                            </span>
                                        </div>

                                        <div className="rounded-[16px] bg-white p-3 text-sm text-ink/85">
                                            <p>{application.product_plan}</p>
                                            {application.reason && (
                                                <p className="mt-1.5 text-xs text-subtle">
                                                    Catatan:{' '}
                                                    {application.reason}
                                                </p>
                                            )}
                                        </div>

                                        {application.approval_blocker && (
                                            <div className="flex items-start gap-2 rounded-[16px] bg-[#FEF3C7] px-3 py-2 text-xs text-[#92400E]">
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
                            <div className="hidden bg-canvas lg:block">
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
                                                        <p className="font-semibold text-ink">
                                                            {
                                                                application.user
                                                                    .name
                                                            }
                                                        </p>
                                                        <p className="text-xs text-subtle">
                                                            {
                                                                application.user
                                                                    .email
                                                            }
                                                        </p>
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="font-semibold text-ink">
                                                            {
                                                                application.store_name
                                                            }
                                                        </p>
                                                        <p className="text-xs text-subtle">
                                                            {application.phone}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell className="max-w-sm whitespace-normal text-ink/85">
                                                        {
                                                            application.product_plan
                                                        }
                                                        {application.reason && (
                                                            <p className="mt-1 text-xs text-subtle">
                                                                Catatan:{' '}
                                                                {
                                                                    application.reason
                                                                }
                                                            </p>
                                                        )}
                                                        {application.approval_blocker && (
                                                            <p className="mt-1.5 inline-flex items-start gap-1.5 rounded-[16px] bg-[#FEF3C7] px-2.5 py-1 text-xs font-medium text-[#92400E]">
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
                                                    <TableCell className="text-subtle">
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
                    className={`rounded-full bg-[#16A34A] text-white hover:opacity-88 ${fullWidth ? 'w-full' : ''}`}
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
    return (
        <ReasonFormDialog
            trigger={
                <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className={`rounded-full border-danger/35 bg-canvas text-[#B91C1C] hover:bg-danger/10 ${fullWidth ? 'w-full' : ''}`}
                >
                    <XCircle className="size-4" aria-hidden="true" />
                    Tolak
                </Button>
            }
            form={rejectApplication.form(application.id)}
            field="rejection_reason"
            title="Tolak pengajuan ini?"
            description={`${application.store_name} · ${application.user.name}`}
            reasonLabel="Alasan"
            reasons={[
                'Data toko belum lengkap',
                'Rencana produk kurang jelas',
                'Produk tidak sesuai aturan sekolah',
            ]}
            messageLabel="Pesan untuk pemohon"
            messagePlaceholder="Jelaskan apa yang perlu dilengkapi"
            notice="Pemohon menerima alasan ini dan bisa mengajukan ulang setelah memperbaikinya."
            submitLabel="Tolak pengajuan"
        />
    );
}

AdminSellerApplicationsIndex.layout = {
    breadcrumbs: [
        { title: 'Pengajuan Penjual', href: '/admin/seller-applications' },
    ],
};
