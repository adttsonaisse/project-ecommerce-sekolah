import { Head, router } from '@inertiajs/react';
import { ArrowRight, Download, Lock, Search, Users } from 'lucide-react';
import { useState } from 'react';
import { shortRupiah } from '@/components/seller/consignment-parts';
import {
    ActivityPager,
    PeriodSelect,
    PillSelect,
} from '@/components/student-activity/activity-controls';
import type { Page } from '@/components/student-activity/activity-controls';
import { ActivityKpi } from '@/components/student-activity/activity-kpi';
import { ExportActivity } from '@/components/student-activity/export-activity';
import {
    ClassComparison,
    DepartmentComparison,
} from '@/components/student-activity/group-comparison';
import { StudentTable } from '@/components/student-activity/student-table';
import { Button } from '@/components/ui/button';
import {
    WorkspaceEmptyState,
    WorkspaceHeader,
    WorkspacePage,
} from '@/components/workspace';
import { count, percent, studentActivityUrl } from '@/lib/student-activity';
import type { ActivityGroup, Period, StudentRow } from '@/lib/student-activity';

type Filters = {
    period: Period;
    department: number | null;
    class_id: number | null;
    activity: 'all' | 'active' | 'inactive';
    sort: 'total' | 'buys' | 'sells' | 'recent' | 'name';
    q: string;
};

type Option = { id: number; name: string };

type Props = {
    scope: {
        is_admin: boolean;
        department: { code: string; name: string } | null;
    };
    filters: Filters;
    /** Null when an admin jurusan has no department yet. */
    report: {
        summary: {
            students: number;
            active: number;
            buys: number;
            sells: number;
            spent: number;
            sold: number;
        };
        groups: ActivityGroup[];
        departments: Option[];
        classes: Option[];
        students: Page<StudentRow>;
    } | null;
};

const ACTIVITY_OPTIONS = [
    { value: 'all', label: 'Semua siswa' },
    { value: 'active', label: 'Pernah transaksi' },
    { value: 'inactive', label: 'Belum transaksi' },
];

const SORT_OPTIONS = [
    { value: 'total', label: 'Transaksi terbanyak' },
    { value: 'buys', label: 'Paling sering beli' },
    { value: 'sells', label: 'Paling sering jual' },
    { value: 'recent', label: 'Transaksi terbaru' },
    { value: 'name', label: 'Nama A–Z' },
];

const withAll = (label: string, options: Option[]) => [
    { value: 'all', label },
    ...options.map(({ id, name }) => ({ value: String(id), label: name })),
];

const toId = (value: string) => (value === 'all' ? null : Number(value));

export default function StudentActivityIndex({
    scope,
    filters,
    report,
}: Props) {
    const [q, setQ] = useState(filters.q);
    const [exportOpen, setExportOpen] = useState(false);
    const [exportStudent, setExportStudent] = useState<StudentRow>();
    const [exportStudentOpen, setExportStudentOpen] = useState(false);
    const { is_admin: isAdmin, department } = scope;
    const baseUrl = studentActivityUrl(isAdmin);

    const apply = (next: Partial<Filters>) =>
        router.get(
            baseUrl,
            Object.fromEntries(
                Object.entries({ ...filters, q, ...next }).filter(
                    ([, value]) => value !== null && value !== '',
                ),
            ),
            { preserveState: true, preserveScroll: true, replace: true },
        );
    const ofWhom = department ? `siswa ${department.code}` : 'semua siswa';

    return (
        <WorkspacePage className="space-y-4">
            <Head title="Aktivitas Siswa" />

            <WorkspaceHeader
                title="Aktivitas siswa"
                description={
                    department
                        ? `Seberapa sering siswa ${department.name} (${department.code}) membeli dan menjual`
                        : 'Seberapa sering siswa di semua jurusan membeli dan menjual'
                }
                actions={
                    report && (
                        <>
                            {!isAdmin && department && (
                                <span className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-soft px-4 text-[13px] font-bold text-brand">
                                    <Lock
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                    Hanya siswa {department.code}
                                </span>
                            )}
                            <PeriodSelect
                                value={filters.period}
                                onChange={(period) => apply({ period })}
                            />
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setExportOpen(true)}
                            >
                                <Download
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Ekspor
                            </Button>
                        </>
                    )
                }
            />

            {report === null ? (
                <WorkspaceEmptyState
                    icon={Users}
                    title="Akunmu belum dipasangkan ke jurusan"
                    description="Minta admin sekolah memilih jurusanmu di menu Pengguna, tab Pengelola. Setelah itu laporan siswa jurusanmu muncul di sini."
                />
            ) : (
                <>
                    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                        <ActivityKpi
                            highlight
                            label="Siswa bertransaksi"
                            value={`${count(report.summary.active)} dari ${count(report.summary.students)}`}
                            hint={`${percent(report.summary.active, report.summary.students)}% dari ${ofWhom}`}
                        />
                        <ActivityKpi
                            label="Pembelian"
                            value={count(report.summary.buys)}
                            hint={`${shortRupiah(report.summary.spent)} dibelanjakan`}
                        />
                        <ActivityKpi
                            label="Penjualan"
                            value={count(report.summary.sells)}
                            hint={`${shortRupiah(report.summary.sold)} hasil jual`}
                        />
                        <ActivityKpi
                            label="Belum bertransaksi"
                            value={count(
                                report.summary.students - report.summary.active,
                            )}
                            hint={`${percent(report.summary.students - report.summary.active, report.summary.students)}% dari ${ofWhom}`}
                            action={
                                <button
                                    type="button"
                                    onClick={() =>
                                        apply({ activity: 'inactive' })
                                    }
                                    className="inline-flex items-center gap-1 rounded-full text-xs font-bold text-brand hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                                >
                                    Lihat daftar
                                    <ArrowRight
                                        className="size-3.5"
                                        aria-hidden="true"
                                    />
                                </button>
                            }
                        />
                    </div>

                    {isAdmin ? (
                        <DepartmentComparison
                            groups={report.groups}
                            selectedId={filters.department}
                            onSelect={(id) =>
                                apply({ department: id, class_id: null })
                            }
                        />
                    ) : (
                        <ClassComparison
                            groups={report.groups}
                            selectedId={filters.class_id}
                            onSelect={(id) => apply({ class_id: id })}
                        />
                    )}

                    <section className="flex flex-col gap-2 rounded-[32px] bg-white p-4 sm:p-5">
                        <div className="flex flex-wrap items-center gap-2">
                            <form
                                role="search"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    apply({});
                                }}
                                className="relative w-full min-w-0 sm:w-auto sm:min-w-56 sm:flex-1"
                            >
                                <Search
                                    className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle"
                                    aria-hidden="true"
                                />
                                <input
                                    type="search"
                                    aria-label="Cari siswa"
                                    value={q}
                                    onChange={(event) =>
                                        setQ(event.target.value)
                                    }
                                    placeholder="Cari nama atau NIS"
                                    className="h-11 w-full rounded-full border border-transparent bg-canvas pr-4 pl-10 text-[13px] font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand sm:h-9"
                                />
                            </form>
                            {isAdmin && (
                                <PillSelect
                                    label="Jurusan"
                                    value={String(filters.department ?? 'all')}
                                    options={withAll(
                                        'Semua jurusan',
                                        report.departments,
                                    ).map((option) => ({
                                        ...option,
                                        short: option.label.split(' · ')[0],
                                    }))}
                                    onChange={(value) =>
                                        apply({
                                            department: toId(value),
                                            class_id: null,
                                        })
                                    }
                                />
                            )}
                            <PillSelect
                                label="Kelas"
                                value={String(filters.class_id ?? 'all')}
                                options={withAll('Semua kelas', report.classes)}
                                onChange={(value) =>
                                    apply({ class_id: toId(value) })
                                }
                            />
                            <PillSelect
                                label="Status transaksi"
                                value={filters.activity}
                                options={ACTIVITY_OPTIONS}
                                onChange={(value) =>
                                    apply({
                                        activity: value as Filters['activity'],
                                    })
                                }
                            />
                            <PillSelect
                                label="Urutkan"
                                value={filters.sort}
                                options={SORT_OPTIONS}
                                onChange={(value) =>
                                    apply({ sort: value as Filters['sort'] })
                                }
                            />
                        </div>

                        {report.students.data.length === 0 ? (
                            <WorkspaceEmptyState
                                icon={Users}
                                title="Tidak ada siswa yang cocok"
                                description="Ubah kata kunci atau filternya."
                            />
                        ) : (
                            <StudentTable
                                students={report.students.data}
                                isAdmin={isAdmin}
                                urlOf={(student, kind) =>
                                    student.user_id === null
                                        ? undefined
                                        : `${baseUrl}/${student.user_id}?period=${filters.period}${kind ? `&kind=${kind}` : ''}`
                                }
                                onExport={(student) => {
                                    setExportStudent(student);
                                    setExportStudentOpen(true);
                                }}
                            />
                        )}

                        <ActivityPager
                            page={report.students}
                            label="siswa"
                            note="satu transaksi = satu pesanan lunas atau satu nota kasir"
                        />
                    </section>

                    <ExportActivity
                        open={exportOpen}
                        onOpenChange={setExportOpen}
                        title="Ekspor aktivitas siswa"
                        description={`${count(report.students.total)} siswa, sesuai filter yang sedang dipakai`}
                        url={`${baseUrl}/export`}
                        query={filters}
                    />
                    <ExportActivity
                        open={exportStudentOpen}
                        onOpenChange={setExportStudentOpen}
                        title="Ekspor transaksi"
                        description={exportStudent?.name ?? ''}
                        url={`${baseUrl}/${exportStudent?.user_id}/export`}
                        query={{ period: filters.period }}
                    />
                </>
            )}
        </WorkspacePage>
    );
}
