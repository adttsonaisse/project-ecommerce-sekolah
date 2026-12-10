import { Form, Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    CheckCircle2,
    FileText,
    FileUp,
    Store,
    XCircle,
} from 'lucide-react';
import { RequestDocumentsDialog } from '@/components/admin/request-documents-dialog';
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
import { cn } from '@/lib/utils';
import {
    index as applicationsIndex,
    reject as rejectApplication,
} from '@/routes/admin/seller-applications';

type SellerApplication = {
    id: number;
    store_name: string;
    phone: string;
    product_plan: string;
    reason: string | null;
    approval_blocker: string | null;
    document_request: {
        items: string[];
        message: string | null;
        deadline: string | null;
    } | null;
    documents: { label: string; url: string }[];
    user: { name: string; email: string };
    created_at: string | null;
};

type Tab = 'new' | 'documents';

type Props = {
    tab: Tab;
    counts: Record<Tab, number>;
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
    tab,
    counts,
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
                            tone={counts.new > 0 ? 'warning' : 'success'}
                            label={`${counts.new} menunggu`}
                        />
                    }
                    description="Tinjau pendaftaran pembeli yang ingin membuka toko di SmeCart."
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error ?? errors.application}
                />

                <nav
                    aria-label="Status pengajuan"
                    className="flex flex-wrap gap-2"
                >
                    {(
                        [
                            ['new', 'Baru'],
                            ['documents', 'Perlu dokumen'],
                        ] as const
                    ).map(([value, label]) => (
                        <Link
                            key={value}
                            href={applicationsIndex({
                                query: {
                                    tab: value === 'new' ? null : value,
                                },
                            })}
                            preserveScroll
                            aria-current={tab === value ? 'page' : undefined}
                            className={cn(
                                'inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors',
                                tab === value
                                    ? 'bg-ink text-white'
                                    : 'bg-white text-ink hover:bg-line',
                            )}
                        >
                            {label}
                            <span className="text-xs tabular-nums opacity-70">
                                {counts[value]}
                            </span>
                        </Link>
                    ))}
                </nav>

                <WorkspaceSection
                    title="Daftar Pengajuan"
                    description="Setujui pemohon dengan rencana produk yang jelas, atau tolak beserta alasannya."
                    noPadding
                >
                    {sellerApplications.data.length === 0 ? (
                        <div className="p-4 sm:p-5">
                            <WorkspaceEmptyState
                                icon={Store}
                                title={
                                    tab === 'documents'
                                        ? 'Tidak ada yang ditunggu'
                                        : 'Tidak ada pengajuan penjual'
                                }
                                description={
                                    tab === 'documents'
                                        ? 'Semua dokumen yang diminta sudah dikirim pemohon.'
                                        : 'Semua pengajuan pembukaan toko sudah selesai ditinjau.'
                                }
                            />
                        </div>
                    ) : (
                        <>
                            {/* Mobile & Tablet Cards */}
                            <div className="divide-y divide-line/60 bg-canvas xl:hidden">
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

                                        <ApplicationDocuments
                                            application={application}
                                        />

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

                                        <div className="grid grid-cols-2 gap-2 [&>*:first-child]:col-span-2">
                                            <ApproveButton
                                                applicationId={application.id}
                                                blocker={
                                                    application.approval_blocker
                                                }
                                                fullWidth
                                            />
                                            <RequestDocumentsButton
                                                application={application}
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
                            <div className="hidden bg-canvas xl:block">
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
                                                        <ApplicationDocuments
                                                            application={
                                                                application
                                                            }
                                                        />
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
                                                            <RequestDocumentsButton
                                                                application={
                                                                    application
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

function RequestDocumentsButton({
    application,
    fullWidth = false,
}: {
    application: SellerApplication;
    fullWidth?: boolean;
}) {
    return (
        <RequestDocumentsDialog application={application}>
            <Button
                type="button"
                size="sm"
                variant="outline"
                className={cn('rounded-full bg-canvas', fullWidth && 'w-full')}
            >
                <FileUp className="size-4" aria-hidden="true" />
                Minta dokumen
            </Button>
        </RequestDocumentsDialog>
    );
}

/** What the applicant still owes, and what they already sent. */
function ApplicationDocuments({
    application,
}: {
    application: SellerApplication;
}) {
    const { document_request: request, documents } = application;

    if (!request && documents.length === 0) {
        return null;
    }

    return (
        <div className="mt-1.5 space-y-1.5 text-xs">
            {request && (
                <p className="rounded-[16px] bg-[#FEF3C7] px-2.5 py-1.5 font-medium text-[#92400E]">
                    Menunggu: {request.items.join(', ')}
                    {request.deadline &&
                        ` · sampai ${formatDate(request.deadline)}`}
                </p>
            )}
            {documents.length > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                    {documents.map((document) => (
                        <li key={document.url}>
                            <a
                                href={document.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 font-semibold text-brand hover:underline"
                            >
                                <FileText
                                    className="size-3.5"
                                    aria-hidden="true"
                                />
                                {document.label}
                            </a>
                        </li>
                    ))}
                </ul>
            )}
        </div>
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
