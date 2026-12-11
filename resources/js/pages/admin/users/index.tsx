import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    CalendarClock,
    Download,
    FileDown,
    FileSpreadsheet,
    GraduationCap,
    KeyRound,
    Search,
    Shield,
    Trash2,
    Upload,
    UserCheck,
    UserPlus,
    Users,
    X,
    RotateCcw,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { DepartmentSelect } from '@/components/admin/department-select';
import { ResetYearDialog } from '@/components/admin/reset-year-dialog';
import {
    EXCEL_OR_CSV,
    ExportDialog,
    downloadFile,
} from '@/components/export-dialog';
import type { ExportSection, ExportValues } from '@/components/export-dialog';
import { ImportDialog } from '@/components/import-dialog';
import InputError from '@/components/input-error';
import { ResetPasswordDialog } from '@/components/reset-password-dialog';
import { Alert } from '@/components/ui/alert';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ModalHead } from '@/components/ui/modal-kit';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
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
    WorkspaceHeaderLinkButton,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge,
} from '@/components/workspace';
import type { PaginationLinkItem, StatusTone } from '@/components/workspace';
import { cn } from '@/lib/utils';
import {
    exportMethod as exportUsers,
    password as resetPassword,
} from '@/routes/admin/users';
import {
    importMethod as importMembers,
    template as memberTemplate,
} from '@/routes/admin/users/members';
import { preview as previewMembers } from '@/routes/admin/users/members/import';

type TabKey = 'student' | 'teacher' | 'staff';

type SchoolClassOption = {
    id: number;
    name: string;
    grade_level: number;
    major_code: string;
    major_name: string;
};

type MemberRow = {
    id: number;
    identity_number: string;
    name: string;
    is_activated: boolean;
    is_expired: boolean;
    is_graduated: boolean;
    expires_at: string | null;
    expires_date: string | null;
    graduated_at: string | null;
    school_class: SchoolClassOption | null;
    user: {
        id: number;
        email: string;
        phone: string | null;
        role: { code: string; label: string };
        products_count: number;
        orders_count: number;
        created_at: string | null;
    } | null;
    created_at: string | null;
};

type StaffUser = {
    id: number;
    name: string;
    email: string;
    role: { code: string; label: string };
    major_group_id: number | null;
    products_count: number;
    orders_count: number;
    created_at: string | null;
};

type Paginated<T> = {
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
    tab: TabKey;
    counts: {
        student: number;
        teacher: number;
        staff: number;
    };
    graduationStats: {
        grade12_active_count: number;
        expired_student_count: number;
    };
    members: Paginated<MemberRow> | null;
    users: Paginated<StaffUser> | null;
    classes: SchoolClassOption[];
    departments: { id: number; name: string }[];
    staffRoles: { code: string; name: string }[];
    memberRoles: { code: string; name: string }[];
    filters: {
        q: string;
        status: string;
        class_id: string;
        role: string;
    };
};

const roleToneMap: Record<string, StatusTone> = {
    admin: 'danger',
    seller: 'success',
    buyer: 'info',
    picket_officer: 'warning',
    admin_jurusan: 'info',
};

const formatDate = (value: string | null) =>
    value
        ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium' }).format(
              new Date(value),
          )
        : '-';

const EXPORT_SECTIONS: ExportSection[] = [
    {
        key: 'columns',
        label: 'Kolom',
        type: 'check',
        options: [
            { value: 'name', label: 'Nama' },
            { value: 'identity', label: 'NIS / NIP' },
            { value: 'class', label: 'Kelas' },
            { value: 'email', label: 'Email' },
            { value: 'phone', label: 'No. HP' },
            { value: 'status', label: 'Status' },
            { value: 'role', label: 'Peran' },
        ],
    },
    EXCEL_OR_CSV,
];

function gradeLabel(gradeLevel: number): string {
    switch (gradeLevel) {
        case 10:
            return 'Kelas X';
        case 11:
            return 'Kelas XI';
        case 12:
            return 'Kelas XII';
        default:
            return `Kelas ${gradeLevel}`;
    }
}

export default function AdminUsersIndex({
    tab,
    counts,
    graduationStats,
    members,
    users,
    classes,
    departments,
    staffRoles,
    filters,
}: Props) {
    const { flash } = usePage().props;
    const [q, setQ] = useState(filters.q);
    const [status, setStatus] = useState(filters.status || '');
    const [classId, setClassId] = useState(filters.class_id || '');
    const [role, setRole] = useState(filters.role || '');

    const [addOpen, setAddOpen] = useState(false);
    const [importOpen, setImportOpen] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
    const [bulkGraduateOpen, setBulkGraduateOpen] = useState(false);
    const [expirationMember, setExpirationMember] = useState<MemberRow | null>(
        null,
    );
    const [summaryDismissed, setSummaryDismissed] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [graduatingId, setGraduatingId] = useState<number | null>(null);
    const [selectedGrade, setSelectedGrade] = useState('');

    const addForm = useForm({
        position_code: tab === 'teacher' ? 'teacher' : 'student',
        identity_number: '',
        name: '',
        class_id: '',
        expires_at: '',
    });

    const bulkGraduateForm = useForm<{
        scope: 'grade_12' | 'class';
        class_id: string;
    }>({
        scope: 'grade_12',
        class_id: '',
    });

    const expirationForm = useForm<{
        expires_at: string;
    }>({
        expires_at: '',
    });

    const gradeLevels = useMemo(
        () =>
            Array.from(
                new Set(classes.map((schoolClass) => schoolClass.grade_level)),
            ).sort((a, b) => a - b),
        [classes],
    );

    const filteredModalClasses = useMemo(
        () =>
            classes.filter(
                (schoolClass) =>
                    String(schoolClass.grade_level) === selectedGrade,
            ),
        [classes, selectedGrade],
    );

    const isStudentTab = tab === 'student';
    const isTeacherTab = tab === 'teacher';
    const isStaffTab = tab === 'staff';
    const identityLabel = isStudentTab ? 'NIS' : 'NIP';

    const switchTab = (nextTab: TabKey) => {
        if (nextTab === tab) {
            return;
        }

        router.get('/admin/users', { tab: nextTab }, { preserveState: false });
    };

    const submitFilters = (event: React.FormEvent) => {
        event.preventDefault();
        const params: Record<string, string> = { tab };

        if (q.trim()) {
            params.q = q.trim();
        }

        if (!isStaffTab && status && status !== 'all') {
            params.status = status;
        }

        if (isStudentTab && classId && classId !== 'all') {
            params.class_id = classId;
        }

        if (isStaffTab && role && role !== 'all') {
            params.role = role;
        }

        router.get('/admin/users', params, {
            preserveState: true,
            replace: true,
        });
    };

    const resetFilters = () => {
        setQ('');
        setStatus('');
        setClassId('');
        setRole('');
        router.get('/admin/users', { tab }, { preserveState: false });
    };

    const openAddDialog = () => {
        addForm.reset();
        addForm.clearErrors();
        addForm.setData({
            position_code: isTeacherTab ? 'teacher' : 'student',
            identity_number: '',
            name: '',
            class_id: '',
            expires_at: '',
        });
        setSelectedGrade('');
        setAddOpen(true);
    };

    const submitAddMember = (event: React.FormEvent) => {
        event.preventDefault();
        addForm.post('/admin/users/members', {
            preserveScroll: true,
            onSuccess: () => {
                setAddOpen(false);
                addForm.reset();
                setSelectedGrade('');
            },
        });
    };

    const openImportDialog = () => setImportOpen(true);

    const deleteMember = (memberId: number) => {
        setDeletingId(memberId);
        router.delete(`/admin/users/members/${memberId}`, {
            preserveScroll: true,
            onFinish: () => setDeletingId(null),
        });
    };

    const graduateMember = (memberId: number) => {
        setGraduatingId(memberId);
        router.post(
            `/admin/users/members/${memberId}/graduate`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setGraduatingId(null),
            },
        );
    };

    const openExpirationDialog = (member: MemberRow) => {
        expirationForm.clearErrors();
        expirationForm.setData('expires_at', member.expires_date ?? '');
        setExpirationMember(member);
    };

    const submitExpiration = (
        event: React.FormEvent,
        clearExpiration = false,
    ) => {
        event.preventDefault();

        if (!expirationMember) {
            return;
        }

        if (clearExpiration) {
            expirationForm.transform(() => ({ expires_at: null }));
        } else {
            expirationForm.transform((data) => ({
                expires_at: data.expires_at.trim() || null,
            }));
        }

        expirationForm.patch(
            `/admin/users/members/${expirationMember.id}/expiration`,
            {
                preserveScroll: true,
                onSuccess: () => setExpirationMember(null),
            },
        );
    };

    const openBulkGraduateDialog = () => {
        bulkGraduateForm.clearErrors();
        bulkGraduateForm.setData({
            scope: 'grade_12',
            class_id: '',
        });
        setBulkGraduateOpen(true);
    };

    const submitBulkGraduate = (event: React.FormEvent) => {
        event.preventDefault();
        bulkGraduateForm.post('/admin/users/members/graduate-bulk', {
            preserveScroll: true,
            onSuccess: () => setBulkGraduateOpen(false),
        });
    };

    const hasActiveFilters = Boolean(
        filters.q || filters.status || filters.class_id || filters.role,
    );

    const activePagination = isStaffTab ? users : members;
    const totalRecords = activePagination?.total ?? 0;
    const usesFilters = (values: ExportValues) =>
        hasActiveFilters &&
        values.tab[0] === tab &&
        values.scope[0] === 'filtered';
    const importSummary = !summaryDismissed ? flash.import_summary : null;

    const exportButton = (
        <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExportOpen(true)}
        >
            <FileDown className="size-4" aria-hidden="true" />
            Ekspor
        </Button>
    );

    return (
        <>
            <Head title="Pengguna Admin" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Daftar Pengguna"
                    description="Kelola data siswa dan guru dari Excel serta akun pengelola SmeCart."
                    actions={
                        isStaffTab ? (
                            <div className="flex flex-wrap items-center gap-2">
                                {exportButton}
                                <WorkspaceHeaderLinkButton
                                    href="/admin/users/create-admin-jurusan"
                                    variant="default"
                                >
                                    <UserPlus
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Buat Admin Jurusan
                                </WorkspaceHeaderLinkButton>
                            </div>
                        ) : (
                            <div className="flex flex-wrap items-center gap-2">
                                <a
                                    href={`/admin/users/members/template/${tab}`}
                                    download
                                    className={cn(
                                        buttonVariants({
                                            variant: 'outline',
                                            size: 'sm',
                                        }),
                                    )}
                                >
                                    <Download
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Template Excel
                                </a>
                                {exportButton}
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={openImportDialog}
                                >
                                    <Upload
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Import Excel
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={openAddDialog}
                                >
                                    <UserPlus
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    {isStudentTab
                                        ? 'Tambah Siswa'
                                        : 'Tambah Guru'}
                                </Button>
                                {isStudentTab && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={openBulkGraduateDialog}
                                        className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                                    >
                                        <GraduationCap
                                            className="size-4"
                                            aria-hidden="true"
                                        />
                                        Luluskan Siswa
                                    </Button>
                                )}
                            </div>
                        )
                    }
                />

                <WorkspaceFlashBanner
                    success={flash.success}
                    error={flash.error}
                />

                <ExportDialog
                    open={exportOpen}
                    onOpenChange={setExportOpen}
                    title="Ekspor pengguna"
                    description="Berisi data pribadi siswa dan guru, simpan dengan aman"
                    sections={[
                        {
                            key: 'tab',
                            label: 'Siapa',
                            type: 'pill',
                            initial: tab,
                            options: [
                                { value: 'student', label: 'Siswa' },
                                { value: 'teacher', label: 'Guru' },
                                { value: 'staff', label: 'Pengelola' },
                            ],
                        },
                        {
                            key: 'scope',
                            label: 'Data yang mana',
                            type: 'choice',
                            options: [
                                {
                                    value: 'filtered',
                                    label: 'Sesuai filter',
                                    description: `${totalRecords} pengguna`,
                                },
                                {
                                    value: 'all',
                                    label: 'Semua',
                                    description: `${counts[tab]} pengguna`,
                                },
                            ],
                            when: (values) =>
                                hasActiveFilters && values.tab[0] === tab,
                        },
                        ...EXPORT_SECTIONS,
                    ]}
                    submitLabel={(values) =>
                        `Ekspor ${usesFilters(values) ? totalRecords : counts[values.tab[0] as TabKey]} pengguna`
                    }
                    onExport={(values) =>
                        downloadFile(
                            exportUsers.url({
                                query: {
                                    tab: values.tab[0],
                                    ...(usesFilters(values)
                                        ? Object.fromEntries(
                                              Object.entries(filters).filter(
                                                  ([, value]) => value !== '',
                                              ),
                                          )
                                        : {}),
                                    columns: values.columns,
                                    format: values.format[0],
                                },
                            }),
                        )
                    }
                />

                {importSummary && (
                    <div
                        role="status"
                        className="rounded-[16px] bg-brand-soft p-4 text-sm text-ink"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <div className="space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <FileSpreadsheet
                                        className="size-4 text-brand"
                                        aria-hidden="true"
                                    />
                                    <span className="font-heading font-extrabold text-ink">
                                        Ringkasan Import{' '}
                                        {importSummary.position_code ===
                                        'teacher'
                                            ? 'Guru'
                                            : 'Siswa'}
                                    </span>
                                    <WorkspaceStatusBadge
                                        tone="success"
                                        label={`${importSummary.created} baru`}
                                    />
                                    <WorkspaceStatusBadge
                                        tone="info"
                                        label={`${importSummary.updated} diperbarui`}
                                    />
                                    {importSummary.skipped > 0 && (
                                        <WorkspaceStatusBadge
                                            tone="warning"
                                            label={`${importSummary.skipped} dilewati`}
                                        />
                                    )}
                                </div>
                                {importSummary.errors.length > 0 && (
                                    <ul className="max-h-40 space-y-1 overflow-y-auto rounded-[16px] bg-canvas p-3 text-xs text-subtle">
                                        {importSummary.errors.map(
                                            (err, idx) => (
                                                <li key={`${err.row}-${idx}`}>
                                                    <span className="font-semibold text-ink">
                                                        Baris {err.row}:
                                                    </span>{' '}
                                                    {err.message}
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => setSummaryDismissed(true)}
                                aria-label="Tutup ringkasan import"
                                className="flex size-8 shrink-0 items-center justify-center rounded-[16px] text-subtle transition-colors hover:bg-canvas hover:text-ink"
                            >
                                <X className="size-4" aria-hidden="true" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Tab Navigation */}
                <div
                    role="tablist"
                    aria-label="Kategori pengguna"
                    className="flex flex-wrap gap-2 border-b border-line/60 pb-3"
                >
                    <button
                        type="button"
                        role="tab"
                        aria-selected={isStudentTab}
                        onClick={() => switchTab('student')}
                        className={cn(
                            'inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors',
                            isStudentTab
                                ? 'bg-brand text-white'
                                : 'bg-white text-ink hover:bg-line',
                        )}
                    >
                        <GraduationCap className="size-4" aria-hidden="true" />
                        Siswa
                        <span
                            className={cn(
                                'rounded-full px-2 py-0.5 text-xs tabular-nums',
                                isStudentTab
                                    ? 'bg-white/20 text-white'
                                    : 'bg-canvas text-subtle',
                            )}
                        >
                            {counts.student}
                        </span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={isTeacherTab}
                        onClick={() => switchTab('teacher')}
                        className={cn(
                            'inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors',
                            isTeacherTab
                                ? 'bg-brand text-white'
                                : 'bg-white text-ink hover:bg-line',
                        )}
                    >
                        <Users className="size-4" aria-hidden="true" />
                        Guru
                        <span
                            className={cn(
                                'rounded-full px-2 py-0.5 text-xs tabular-nums',
                                isTeacherTab
                                    ? 'bg-white/20 text-white'
                                    : 'bg-canvas text-subtle',
                            )}
                        >
                            {counts.teacher}
                        </span>
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={isStaffTab}
                        onClick={() => switchTab('staff')}
                        className={cn(
                            'inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors',
                            isStaffTab
                                ? 'bg-brand text-white'
                                : 'bg-white text-ink hover:bg-line',
                        )}
                    >
                        <Shield className="size-4" aria-hidden="true" />
                        Pengelola
                        <span
                            className={cn(
                                'rounded-full px-2 py-0.5 text-xs tabular-nums',
                                isStaffTab
                                    ? 'bg-white/20 text-white'
                                    : 'bg-canvas text-subtle',
                            )}
                        >
                            {counts.staff}
                        </span>
                    </button>
                </div>

                {/* Filter Bar */}
                <WorkspaceFilterBar onSubmit={submitFilters}>
                    <div
                        className={cn(
                            'grid gap-3',
                            isStudentTab
                                ? 'lg:grid-cols-[1fr_11rem_13rem_auto]'
                                : 'lg:grid-cols-[1fr_12rem_auto]',
                        )}
                    >
                        <div className="relative">
                            <Label htmlFor="search-users" className="sr-only">
                                Cari pengguna
                            </Label>
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle"
                                aria-hidden="true"
                            />
                            <Input
                                id="search-users"
                                value={q}
                                onChange={(event) => setQ(event.target.value)}
                                placeholder={
                                    isStaffTab
                                        ? 'Nama atau alamat email...'
                                        : `Nama, ${identityLabel}, atau email...`
                                }
                                className="pl-10"
                            />
                        </div>

                        {!isStaffTab ? (
                            <Select value={status} onValueChange={setStatus}>
                                <SelectTrigger
                                    aria-label="Filter status aktivasi"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Semua status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectLabel>Status Akun</SelectLabel>
                                        <SelectItem value="all">
                                            Semua status
                                        </SelectItem>
                                        <SelectItem value="active">
                                            Aktif
                                        </SelectItem>
                                        <SelectItem value="pending">
                                            Belum Aktivasi
                                        </SelectItem>
                                        {isStudentTab && (
                                            <SelectItem value="expired">
                                                Lulus / Expired
                                            </SelectItem>
                                        )}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        ) : (
                            <Select value={role} onValueChange={setRole}>
                                <SelectTrigger
                                    aria-label="Filter peran pengelola"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Semua peran" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectLabel>Peran</SelectLabel>
                                        <SelectItem value="all">
                                            Semua peran
                                        </SelectItem>
                                        {staffRoles.map((item) => (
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
                        )}

                        {isStudentTab && (
                            <Select value={classId} onValueChange={setClassId}>
                                <SelectTrigger
                                    aria-label="Filter kelas siswa"
                                    className="w-full"
                                >
                                    <SelectValue placeholder="Semua kelas" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        <SelectLabel>Kelas</SelectLabel>
                                        <SelectItem value="all">
                                            Semua kelas
                                        </SelectItem>
                                        {classes.map((item) => (
                                            <SelectItem
                                                key={item.id}
                                                value={String(item.id)}
                                            >
                                                {item.name}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                        )}

                        <div className="flex gap-2">
                            <Button
                                type="submit"
                                className="flex-1 lg:flex-none"
                            >
                                Terapkan
                            </Button>
                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={resetFilters}
                                >
                                    Reset
                                </Button>
                            )}
                        </div>
                    </div>
                </WorkspaceFilterBar>

                {/* Table Section */}
                {isStaffTab && users && (
                    <WorkspaceSection
                        title="Akun Pengelola"
                        description={`${users.from ?? 0} sampai ${users.to ?? 0} dari ${users.total} pengelola`}
                        noPadding
                    >
                        {users.data.length === 0 ? (
                            <div className="p-4 sm:p-5">
                                <WorkspaceEmptyState
                                    icon={Shield}
                                    title="Pengelola tidak ditemukan"
                                    description="Coba ubah kata kunci pencarian atau pilih peran lain."
                                />
                            </div>
                        ) : (
                            <>
                                <div className="divide-y divide-line/60 bg-canvas md:hidden">
                                    {users.data.map((user) => (
                                        <div
                                            key={user.id}
                                            className="space-y-2.5 p-4"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="font-heading font-extrabold text-ink">
                                                        {user.name}
                                                    </p>
                                                    <p className="truncate text-xs text-subtle">
                                                        {user.email}
                                                    </p>
                                                </div>
                                                <WorkspaceStatusBadge
                                                    tone={
                                                        roleToneMap[
                                                            user.role.code
                                                        ] ?? 'neutral'
                                                    }
                                                    label={user.role.label}
                                                />
                                            </div>
                                            {user.role.code ===
                                                'admin_jurusan' && (
                                                <DepartmentSelect
                                                    user={user}
                                                    departments={departments}
                                                />
                                            )}
                                            <div className="grid grid-cols-3 gap-2 rounded-[16px] bg-white p-3 text-xs">
                                                <div>
                                                    <p className="text-subtle">
                                                        Produk
                                                    </p>
                                                    <p className="mt-0.5 font-semibold text-ink tabular-nums">
                                                        {user.products_count}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-subtle">
                                                        Pesanan
                                                    </p>
                                                    <p className="mt-0.5 font-semibold text-ink tabular-nums">
                                                        {user.orders_count}
                                                    </p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-subtle">
                                                        Terdaftar
                                                    </p>
                                                    <p className="mt-0.5 font-semibold text-ink">
                                                        {formatDate(
                                                            user.created_at,
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                            {user.role.code !== 'admin' && (
                                                <div className="flex justify-end">
                                                    <ResetPasswordButton
                                                        id={user.id}
                                                        name={user.name}
                                                        email={user.email}
                                                        meta={user.role.label}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>

                                <div className="hidden bg-canvas md:block">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Pengguna</TableHead>
                                                <TableHead>Peran</TableHead>
                                                <TableHead>Jurusan</TableHead>
                                                <TableHead>Produk</TableHead>
                                                <TableHead>Pesanan</TableHead>
                                                <TableHead>Terdaftar</TableHead>
                                                <TableHead className="text-right">
                                                    Aksi
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {users.data.map((user) => (
                                                <TableRow key={user.id}>
                                                    <TableCell>
                                                        <p className="font-semibold text-ink">
                                                            {user.name}
                                                        </p>
                                                        <p className="text-xs text-subtle">
                                                            {user.email}
                                                        </p>
                                                    </TableCell>
                                                    <TableCell>
                                                        <WorkspaceStatusBadge
                                                            tone={
                                                                roleToneMap[
                                                                    user.role
                                                                        .code
                                                                ] ?? 'neutral'
                                                            }
                                                            label={
                                                                user.role.label
                                                            }
                                                        />
                                                    </TableCell>
                                                    <TableCell>
                                                        {user.role.code ===
                                                        'admin_jurusan' ? (
                                                            <DepartmentSelect
                                                                user={user}
                                                                departments={
                                                                    departments
                                                                }
                                                            />
                                                        ) : (
                                                            '-'
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="tabular-nums">
                                                        {user.products_count}
                                                    </TableCell>
                                                    <TableCell className="tabular-nums">
                                                        {user.orders_count}
                                                    </TableCell>
                                                    <TableCell className="text-subtle">
                                                        {formatDate(
                                                            user.created_at,
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        {user.role.code !==
                                                            'admin' && (
                                                            <ResetPasswordButton
                                                                id={user.id}
                                                                name={user.name}
                                                                email={
                                                                    user.email
                                                                }
                                                                meta={
                                                                    user.role
                                                                        .label
                                                                }
                                                            />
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
                )}

                {!isStaffTab && members && (
                    <WorkspaceSection
                        title={isStudentTab ? 'Data Siswa' : 'Data Guru'}
                        description={`${members.from ?? 0} sampai ${members.to ?? 0} dari ${members.total} ${isStudentTab ? 'siswa' : 'guru'}`}
                        noPadding
                    >
                        {members.data.length === 0 ? (
                            <div className="p-4 sm:p-5">
                                <WorkspaceEmptyState
                                    icon={isStudentTab ? GraduationCap : Users}
                                    title={
                                        isStudentTab
                                            ? 'Belum ada data siswa'
                                            : 'Belum ada data guru'
                                    }
                                    description={
                                        hasActiveFilters
                                            ? 'Coba ubah kata kunci atau filter yang dipilih.'
                                            : `Import file Excel atau tambah data ${isStudentTab ? 'siswa' : 'guru'} secara manual.`
                                    }
                                />
                            </div>
                        ) : (
                            <>
                                {/* Mobile Cards */}
                                <div className="divide-y divide-line/60 bg-canvas md:hidden">
                                    {members.data.map((member) => (
                                        <div
                                            key={member.id}
                                            className="space-y-3 p-4"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="text-xs font-semibold text-brand tabular-nums">
                                                        {identityLabel}:{' '}
                                                        {member.identity_number}
                                                    </p>
                                                    <p className="font-heading font-extrabold text-ink">
                                                        {member.name}
                                                    </p>
                                                    {member.user ? (
                                                        <p className="truncate text-xs text-subtle">
                                                            {member.user.email}
                                                        </p>
                                                    ) : (
                                                        <p className="text-xs text-subtle">
                                                            Belum mendaftar di
                                                            SmeCart
                                                        </p>
                                                    )}
                                                </div>
                                                <WorkspaceStatusBadge
                                                    tone={
                                                        isStudentTab &&
                                                        member.is_expired
                                                            ? 'danger'
                                                            : member.is_activated
                                                              ? 'success'
                                                              : 'warning'
                                                    }
                                                    label={
                                                        isStudentTab &&
                                                        member.is_expired
                                                            ? 'Lulus / Expired'
                                                            : member.is_activated
                                                              ? 'Aktif'
                                                              : 'Belum Aktivasi'
                                                    }
                                                />
                                            </div>

                                            <div className="grid grid-cols-2 gap-2 rounded-[16px] bg-white p-3 text-xs">
                                                {isStudentTab && (
                                                    <div>
                                                        <p className="text-subtle">
                                                            Kelas / Jurusan
                                                        </p>
                                                        <p className="mt-0.5 font-semibold text-ink">
                                                            {member.school_class
                                                                ?.name ?? '-'}
                                                        </p>
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="text-subtle">
                                                        Peran & Aktivitas
                                                    </p>
                                                    <p className="mt-0.5 font-semibold text-ink">
                                                        {member.user
                                                            ? `${member.user.role.label} · ${member.user.products_count} prd · ${member.user.orders_count} psn`
                                                            : '-'}
                                                    </p>
                                                </div>
                                                {isStudentTab && (
                                                    <div className="col-span-2 border-t border-line/60 pt-2">
                                                        <p className="text-subtle">
                                                            Masa Berlaku Akun
                                                        </p>
                                                        <p className="mt-0.5 font-semibold text-ink">
                                                            {member.graduated_at
                                                                ? `Lulus ${formatDate(member.graduated_at)}`
                                                                : member.expires_at
                                                                  ? `Aktif s/d ${formatDate(member.expires_at)}`
                                                                  : 'Tanpa batas waktu'}
                                                        </p>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap justify-end gap-1.5">
                                                {member.user &&
                                                    !member.is_expired && (
                                                        <ResetPasswordButton
                                                            id={member.user.id}
                                                            name={member.name}
                                                            email={
                                                                member.user
                                                                    .email
                                                            }
                                                            meta={
                                                                member
                                                                    .school_class
                                                                    ?.name ??
                                                                member.user.role
                                                                    .label
                                                            }
                                                        />
                                                    )}
                                                {isStudentTab && (
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        size="xs"
                                                        onClick={() =>
                                                            openExpirationDialog(
                                                                member,
                                                            )
                                                        }
                                                    >
                                                        <CalendarClock
                                                            className="size-3.5"
                                                            aria-hidden="true"
                                                        />
                                                        {member.is_expired
                                                            ? 'Perpanjang'
                                                            : 'Atur Expired'}
                                                    </Button>
                                                )}
                                                {isStudentTab &&
                                                    !member.is_expired && (
                                                        <GraduateMemberButton
                                                            member={member}
                                                            busy={
                                                                graduatingId ===
                                                                member.id
                                                            }
                                                            onConfirm={() =>
                                                                graduateMember(
                                                                    member.id,
                                                                )
                                                            }
                                                        />
                                                    )}
                                                {!member.is_activated && (
                                                    <DeleteMemberButton
                                                        member={member}
                                                        identityLabel={
                                                            identityLabel
                                                        }
                                                        busy={
                                                            deletingId ===
                                                            member.id
                                                        }
                                                        onConfirm={() =>
                                                            deleteMember(
                                                                member.id,
                                                            )
                                                        }
                                                    />
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                {/* Desktop Table */}
                                <div className="hidden bg-canvas md:block">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>
                                                    {identityLabel}
                                                </TableHead>
                                                <TableHead>
                                                    {isStudentTab
                                                        ? 'Siswa'
                                                        : 'Guru'}
                                                </TableHead>
                                                {isStudentTab && (
                                                    <TableHead>
                                                        Kelas / Jurusan
                                                    </TableHead>
                                                )}
                                                <TableHead>Status</TableHead>
                                                {isStudentTab && (
                                                    <TableHead>
                                                        Masa Berlaku
                                                    </TableHead>
                                                )}
                                                <TableHead>Peran</TableHead>
                                                <TableHead>Aktivitas</TableHead>
                                                <TableHead className="sticky right-0 bg-canvas text-right">
                                                    Aksi
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {members.data.map((member) => (
                                                <TableRow key={member.id}>
                                                    <TableCell className="font-mono text-xs font-semibold text-ink">
                                                        {member.identity_number}
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className="font-semibold text-ink">
                                                            {member.name}
                                                        </p>
                                                        {member.user ? (
                                                            <p className="text-xs text-subtle">
                                                                {
                                                                    member.user
                                                                        .email
                                                                }
                                                            </p>
                                                        ) : (
                                                            <p className="text-xs text-subtle">
                                                                Belum aktivasi
                                                            </p>
                                                        )}
                                                    </TableCell>
                                                    {isStudentTab && (
                                                        <TableCell>
                                                            {member.school_class ? (
                                                                <div>
                                                                    <p className="font-medium text-ink">
                                                                        {
                                                                            member
                                                                                .school_class
                                                                                .name
                                                                        }
                                                                    </p>
                                                                    <p className="text-xs text-subtle">
                                                                        {
                                                                            member
                                                                                .school_class
                                                                                .major_name
                                                                        }
                                                                    </p>
                                                                </div>
                                                            ) : (
                                                                <span className="text-subtle">
                                                                    -
                                                                </span>
                                                            )}
                                                        </TableCell>
                                                    )}
                                                    <TableCell>
                                                        <WorkspaceStatusBadge
                                                            tone={
                                                                isStudentTab &&
                                                                member.is_expired
                                                                    ? 'danger'
                                                                    : member.is_activated
                                                                      ? 'success'
                                                                      : 'warning'
                                                            }
                                                            label={
                                                                isStudentTab &&
                                                                member.is_expired
                                                                    ? 'Lulus / Expired'
                                                                    : member.is_activated
                                                                      ? 'Aktif'
                                                                      : 'Belum Aktivasi'
                                                            }
                                                        />
                                                    </TableCell>
                                                    {isStudentTab && (
                                                        <TableCell className="text-xs text-ink">
                                                            {member.graduated_at ? (
                                                                <span className="font-medium text-[#B91C1C]">
                                                                    Lulus{' '}
                                                                    {formatDate(
                                                                        member.graduated_at,
                                                                    )}
                                                                </span>
                                                            ) : member.expires_at ? (
                                                                <span>
                                                                    s/d{' '}
                                                                    {formatDate(
                                                                        member.expires_at,
                                                                    )}
                                                                </span>
                                                            ) : (
                                                                <span className="text-subtle">
                                                                    Tanpa batas
                                                                </span>
                                                            )}
                                                        </TableCell>
                                                    )}
                                                    <TableCell>
                                                        {member.user ? (
                                                            <WorkspaceStatusBadge
                                                                tone={
                                                                    roleToneMap[
                                                                        member
                                                                            .user
                                                                            .role
                                                                            .code
                                                                    ] ??
                                                                    'neutral'
                                                                }
                                                                label={
                                                                    member.user
                                                                        .role
                                                                        .label
                                                                }
                                                            />
                                                        ) : (
                                                            <span className="text-subtle">
                                                                -
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-xs text-ink tabular-nums">
                                                        {member.user
                                                            ? `${member.user.products_count} produk · ${member.user.orders_count} pesanan`
                                                            : '-'}
                                                    </TableCell>
                                                    <TableCell className="sticky right-0 bg-canvas text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            {isStudentTab && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="xs"
                                                                    onClick={() =>
                                                                        openExpirationDialog(
                                                                            member,
                                                                        )
                                                                    }
                                                                    className="text-ink hover:bg-white"
                                                                >
                                                                    <CalendarClock
                                                                        className="size-3.5"
                                                                        aria-hidden="true"
                                                                    />
                                                                    {member.is_expired
                                                                        ? 'Perpanjang'
                                                                        : 'Expired'}
                                                                </Button>
                                                            )}
                                                            {isStudentTab &&
                                                                !member.is_expired && (
                                                                    <GraduateMemberButton
                                                                        member={
                                                                            member
                                                                        }
                                                                        busy={
                                                                            graduatingId ===
                                                                            member.id
                                                                        }
                                                                        onConfirm={() =>
                                                                            graduateMember(
                                                                                member.id,
                                                                            )
                                                                        }
                                                                    />
                                                                )}
                                                            {!member.is_activated && (
                                                                <DeleteMemberButton
                                                                    member={
                                                                        member
                                                                    }
                                                                    identityLabel={
                                                                        identityLabel
                                                                    }
                                                                    busy={
                                                                        deletingId ===
                                                                        member.id
                                                                    }
                                                                    onConfirm={() =>
                                                                        deleteMember(
                                                                            member.id,
                                                                        )
                                                                    }
                                                                />
                                                            )}
                                                            {member.user &&
                                                                !member.is_expired && (
                                                                    <ResetPasswordButton
                                                                        id={
                                                                            member
                                                                                .user
                                                                                .id
                                                                        }
                                                                        name={
                                                                            member.name
                                                                        }
                                                                        email={
                                                                            member
                                                                                .user
                                                                                .email
                                                                        }
                                                                        meta={
                                                                            member
                                                                                .school_class
                                                                                ?.name ??
                                                                            member
                                                                                .user
                                                                                .role
                                                                                .label
                                                                        }
                                                                    />
                                                                )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </>
                        )}
                    </WorkspaceSection>
                )}

                {activePagination && totalRecords > 0 && (
                    <WorkspacePagination
                        links={activePagination.links}
                        prevUrl={activePagination.prev_page_url}
                        nextUrl={activePagination.next_page_url}
                        currentPage={activePagination.current_page}
                        lastPage={activePagination.last_page}
                        from={activePagination.from}
                        to={activePagination.to}
                        total={activePagination.total}
                        itemLabel={
                            isStudentTab
                                ? 'siswa'
                                : isTeacherTab
                                  ? 'guru'
                                  : 'pengelola'
                        }
                    />
                )}
                {isStudentTab && (
                    <section className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] bg-white p-5">
                        <div className="min-w-0 flex-1 basis-64">
                            <h2 className="font-heading text-base font-extrabold text-ink">
                                Reset tahun ajaran
                            </h2>
                            <p className="mt-1 text-xs leading-5 text-subtle">
                                Menaikkan kelas, meluluskan siswa kelas XII, dan
                                menutup toko mereka.
                            </p>
                        </div>
                        <ResetYearDialog>
                            <Button
                                type="button"
                                variant="outline"
                                className="rounded-full border-danger/35 text-[#B91C1C] hover:bg-danger/10"
                            >
                                <RotateCcw
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Jalankan reset
                            </Button>
                        </ResetYearDialog>
                    </section>
                )}
            </WorkspacePage>

            {/* Manual Add Dialog */}
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogContent variant="drawer">
                    <ModalHead icon={UserPlus}>
                        <DialogTitle>
                            {isStudentTab
                                ? 'Tambah Data Siswa'
                                : 'Tambah Data Guru'}
                        </DialogTitle>
                        <DialogDescription>
                            Data yang ditambahkan dapat langsung digunakan untuk
                            registrasi akun di SmeCart.
                        </DialogDescription>
                    </ModalHead>
                    <form onSubmit={submitAddMember} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="add-identity-number">
                                {identityLabel}
                            </Label>
                            <Input
                                id="add-identity-number"
                                value={addForm.data.identity_number}
                                onChange={(event) =>
                                    addForm.setData(
                                        'identity_number',
                                        event.target.value,
                                    )
                                }
                                placeholder={
                                    isStudentTab
                                        ? 'Contoh: 10240001'
                                        : 'Contoh: 198501012010011001'
                                }
                                required
                            />
                            <InputError
                                message={addForm.errors.identity_number}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="add-name">Nama Lengkap</Label>
                            <Input
                                id="add-name"
                                value={addForm.data.name}
                                onChange={(event) =>
                                    addForm.setData('name', event.target.value)
                                }
                                placeholder="Masukkan nama lengkap"
                                required
                            />
                            <InputError message={addForm.errors.name} />
                        </div>

                        {isStudentTab && (
                            <>
                                <div className="space-y-1.5">
                                    <Label htmlFor="add-grade-level">
                                        Kelas
                                    </Label>
                                    <Select
                                        value={selectedGrade}
                                        onValueChange={(value) => {
                                            setSelectedGrade(value);
                                            addForm.setData('class_id', '');
                                        }}
                                    >
                                        <SelectTrigger id="add-grade-level">
                                            <SelectValue placeholder="Pilih kelas" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>Kelas</SelectLabel>
                                                {gradeLevels.map((level) => (
                                                    <SelectItem
                                                        key={level}
                                                        value={String(level)}
                                                    >
                                                        {gradeLabel(level)}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="add-class-id">
                                        Jurusan
                                    </Label>
                                    <Select
                                        value={addForm.data.class_id}
                                        onValueChange={(value) =>
                                            addForm.setData('class_id', value)
                                        }
                                        disabled={!selectedGrade}
                                    >
                                        <SelectTrigger id="add-class-id">
                                            <SelectValue
                                                placeholder={
                                                    selectedGrade
                                                        ? 'Pilih jurusan'
                                                        : 'Pilih kelas dulu'
                                                }
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>
                                                    Jurusan
                                                </SelectLabel>
                                                {filteredModalClasses.map(
                                                    (item) => (
                                                        <SelectItem
                                                            key={item.id}
                                                            value={String(
                                                                item.id,
                                                            )}
                                                        >
                                                            {item.major_code} —{' '}
                                                            {item.major_name}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                    <InputError
                                        message={addForm.errors.class_id}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="add-expires-at">
                                        Tanggal Expired Akun (Opsional)
                                    </Label>
                                    <Input
                                        id="add-expires-at"
                                        type="date"
                                        value={addForm.data.expires_at}
                                        onChange={(event) =>
                                            addForm.setData(
                                                'expires_at',
                                                event.target.value,
                                            )
                                        }
                                    />
                                    <p className="text-xs text-subtle">
                                        Kosongkan untuk otomatis berlaku selama
                                        3 tahun (setelah 3 tahun akun otomatis
                                        non-aktif).
                                    </p>
                                    <InputError
                                        message={addForm.errors.expires_at}
                                    />
                                </div>
                            </>
                        )}

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setAddOpen(false)}
                                disabled={addForm.processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={addForm.processing}>
                                {addForm.processing && <Spinner />}
                                Simpan Data
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Import Excel Dialog */}
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                title="Import pengguna"
                description="Tambah atau perbarui banyak akun sekaligus dari Excel"
                unit="Akun"
                nameLabel="Nama"
                updates
                kinds={{
                    field: 'position_code',
                    options: [
                        { value: 'student', label: 'Siswa' },
                        { value: 'teacher', label: 'Guru' },
                    ],
                }}
                initialKind={isTeacherTab ? 'teacher' : 'student'}
                previewUrl={previewMembers().url}
                submitUrl={importMembers().url}
                templateUrl={(kind) => memberTemplate(kind).url}
                columns={(kind) =>
                    kind === 'student'
                        ? 'nis, nama_lengkap, kelas, jurusan'
                        : 'nip, nama_lengkap'
                }
                notice="Data dengan NIS atau NIP yang sama akan diperbarui."
                onImported={() => setSummaryDismissed(false)}
            />

            {/* Bulk Graduation Dialog */}
            <Dialog open={bulkGraduateOpen} onOpenChange={setBulkGraduateOpen}>
                <DialogContent>
                    <ModalHead icon={GraduationCap}>
                        <DialogTitle>Luluskan Siswa</DialogTitle>
                        <DialogDescription>
                            Akun siswa yang diluluskan langsung kedaluwarsa,
                            sesi login aktifnya dihentikan, dan produk tokonya
                            disembunyikan dari katalog.
                        </DialogDescription>
                    </ModalHead>
                    <form onSubmit={submitBulkGraduate} className="space-y-4">
                        <div className="space-y-2">
                            <Label>Target Kelulusan</Label>
                            <div className="grid gap-2">
                                <label className="flex cursor-pointer items-center gap-3 rounded-[16px] border border-line/60 p-3 transition-colors hover:bg-white has-checked:border-brand has-checked:bg-white">
                                    <input
                                        type="radio"
                                        name="graduate-scope"
                                        checked={
                                            bulkGraduateForm.data.scope ===
                                            'grade_12'
                                        }
                                        onChange={() =>
                                            bulkGraduateForm.setData({
                                                scope: 'grade_12',
                                                class_id: '',
                                            })
                                        }
                                    />
                                    <div className="text-sm">
                                        <p className="font-semibold text-ink">
                                            Semua Siswa Kelas XII
                                        </p>
                                        <p className="text-xs text-subtle">
                                            {
                                                graduationStats.grade12_active_count
                                            }{' '}
                                            siswa aktif di seluruh jurusan Kelas
                                            XII
                                        </p>
                                    </div>
                                </label>

                                <label className="flex cursor-pointer items-center gap-3 rounded-[16px] border border-line/60 p-3 transition-colors hover:bg-white has-checked:border-brand has-checked:bg-white">
                                    <input
                                        type="radio"
                                        name="graduate-scope"
                                        checked={
                                            bulkGraduateForm.data.scope ===
                                            'class'
                                        }
                                        onChange={() =>
                                            bulkGraduateForm.setData(
                                                'scope',
                                                'class',
                                            )
                                        }
                                    />
                                    <div className="text-sm">
                                        <p className="font-semibold text-ink">
                                            Pilih Kelas Tertentu
                                        </p>
                                        <p className="text-xs text-subtle">
                                            Luluskan seluruh siswa aktif dalam
                                            satu kelas spesifik
                                        </p>
                                    </div>
                                </label>
                            </div>
                        </div>

                        {bulkGraduateForm.data.scope === 'class' && (
                            <div className="space-y-1.5">
                                <Label htmlFor="bulk-graduate-class">
                                    Pilih Kelas
                                </Label>
                                <Select
                                    value={bulkGraduateForm.data.class_id}
                                    onValueChange={(value) =>
                                        bulkGraduateForm.setData(
                                            'class_id',
                                            value,
                                        )
                                    }
                                >
                                    <SelectTrigger id="bulk-graduate-class">
                                        <SelectValue placeholder="Pilih kelas..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectLabel>Kelas</SelectLabel>
                                            {classes.map((item) => (
                                                <SelectItem
                                                    key={item.id}
                                                    value={String(item.id)}
                                                >
                                                    {item.name} —{' '}
                                                    {item.major_name}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={bulkGraduateForm.errors.class_id}
                                />
                            </div>
                        )}

                        <Alert variant="compact" tone="info">
                            Jika diperlukan nanti, admin tetap dapat
                            mengaktifkan kembali akun siswa lewat tombol{' '}
                            <span className="font-semibold">Perpanjang</span>.
                        </Alert>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setBulkGraduateOpen(false)}
                                disabled={bulkGraduateForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    bulkGraduateForm.processing ||
                                    (bulkGraduateForm.data.scope === 'class' &&
                                        !bulkGraduateForm.data.class_id)
                                }
                                className="bg-amber-600 text-white hover:bg-amber-700"
                            >
                                {bulkGraduateForm.processing && <Spinner />}
                                Luluskan Sekarang
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Expiration Date Dialog */}
            <Dialog
                open={expirationMember !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setExpirationMember(null);
                    }
                }}
            >
                <DialogContent>
                    <ModalHead icon={CalendarClock}>
                        <DialogTitle>
                            {expirationMember?.is_expired
                                ? 'Perpanjang Masa Berlaku Akun'
                                : 'Atur Tanggal Expired Siswa'}
                        </DialogTitle>
                        <DialogDescription>
                            {expirationMember
                                ? `Atur batas masa berlaku akun untuk ${expirationMember.name} (NIS: ${expirationMember.identity_number}). Memilih tanggal masa depan akan mengaktifkan kembali akun yang lulus/kedaluwarsa.`
                                : ''}
                        </DialogDescription>
                    </ModalHead>
                    <form
                        onSubmit={(event) => submitExpiration(event, false)}
                        className="space-y-4"
                    >
                        <div className="space-y-1.5">
                            <Label htmlFor="member-expiration-date">
                                Berlaku Hingga Tanggal
                            </Label>
                            <Input
                                id="member-expiration-date"
                                type="date"
                                value={expirationForm.data.expires_at}
                                onChange={(event) =>
                                    expirationForm.setData(
                                        'expires_at',
                                        event.target.value,
                                    )
                                }
                            />
                            <InputError
                                message={expirationForm.errors.expires_at}
                            />
                        </div>

                        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={(event) =>
                                    submitExpiration(event, true)
                                }
                                disabled={expirationForm.processing}
                            >
                                Hapus Batas Tanggal
                            </Button>
                            <div className="flex gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setExpirationMember(null)}
                                    disabled={expirationForm.processing}
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={
                                        expirationForm.processing ||
                                        !expirationForm.data.expires_at
                                    }
                                >
                                    {expirationForm.processing && <Spinner />}
                                    Simpan Tanggal
                                </Button>
                            </div>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

function ResetPasswordButton({
    id,
    name,
    email,
    meta,
}: {
    id: number;
    name: string;
    email: string;
    meta: string;
}) {
    const { temporaryPassword } = usePage().props as unknown as {
        temporaryPassword: string | null;
    };

    return (
        <ResetPasswordDialog
            name={name}
            email={email}
            meta={meta}
            url={resetPassword(id).url}
            notice={`${name} dikeluarkan dari semua perangkat.`}
            temporaryPassword={temporaryPassword}
        >
            <Button
                type="button"
                variant="ghost"
                size="xs"
                className="text-ink hover:bg-white"
            >
                <KeyRound className="size-3.5" aria-hidden="true" />
                Reset sandi
            </Button>
        </ResetPasswordDialog>
    );
}

function GraduateMemberButton({
    member,
    busy,
    onConfirm,
}: {
    member: MemberRow;
    busy: boolean;
    onConfirm: () => void;
}) {
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    disabled={busy}
                    className="text-amber-800 hover:bg-amber-50 hover:text-amber-900"
                >
                    <UserCheck className="size-3.5" aria-hidden="true" />
                    Luluskan
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <ModalHead tone="warning">
                    <AlertDialogTitle>Tandai siswa lulus?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Akun siswa{' '}
                        <span className="font-semibold">{member.name}</span>{' '}
                        (NIS: {member.identity_number}) akan langsung
                        kedaluwarsa sehingga tidak bisa login ataupun mendaftar
                        ulang, dan produk tokonya disembunyikan.
                    </AlertDialogDescription>
                </ModalHead>
                <AlertDialogFooter>
                    <AlertDialogCancel asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </AlertDialogCancel>
                    <AlertDialogAction asChild>
                        <Button type="button" onClick={onConfirm}>
                            Ya, luluskan
                        </Button>
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

function DeleteMemberButton({
    member,
    identityLabel,
    busy,
    onConfirm,
}: {
    member: MemberRow;
    identityLabel: string;
    busy: boolean;
    onConfirm: () => void;
}) {
    return (
        <AlertDialog>
            <AlertDialogTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    disabled={busy}
                    className="text-[#B91C1C] hover:bg-danger/10 hover:text-[#B91C1C]"
                >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    Hapus
                </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <ModalHead tone="danger">
                    <AlertDialogTitle>Hapus data sekolah?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Data{' '}
                        <span className="font-semibold">{member.name}</span> (
                        {identityLabel}: {member.identity_number}) akan dihapus
                        dari daftar dan tidak dapat dipakai untuk mendaftar.
                    </AlertDialogDescription>
                </ModalHead>
                <AlertDialogFooter>
                    <AlertDialogCancel asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </AlertDialogCancel>
                    <AlertDialogAction asChild>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={onConfirm}
                        >
                            Ya, hapus
                        </Button>
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

AdminUsersIndex.layout = {
    breadcrumbs: [{ title: 'Pengguna', href: '/admin/users' }],
};
