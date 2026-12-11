import { Link } from '@inertiajs/react';
import {
    Download,
    Ellipsis,
    Eye,
    ShoppingBag,
    Store,
    UserRound,
} from 'lucide-react';
import { rupiah } from '@/components/seller/consignment-parts';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { initialsOf } from '@/lib/avatar-tone';
import { count, formatActivityDate } from '@/lib/student-activity';
import type { StudentRow } from '@/lib/student-activity';
import { cn } from '@/lib/utils';

type Props = {
    students: StudentRow[];
    isAdmin: boolean;
    /** The page about one student, or undefined before they have an account. */
    urlOf: (student: StudentRow, kind?: 'buy' | 'sell') => string | undefined;
    onExport: (student: StudentRow) => void;
};

export function StudentTable(props: Props) {
    const { students, isAdmin, urlOf } = props;

    return (
        <>
            <ul className="divide-y divide-line lg:hidden">
                {students.map((student) => (
                    <li
                        key={student.key}
                        className="flex flex-col gap-2.5 py-3.5"
                    >
                        <div className="flex items-center gap-2.5">
                            <Name student={student} url={urlOf(student)} />
                            <Actions student={student} {...props} />
                        </div>
                        <p className="text-[13px] font-medium text-subtle tabular-nums">
                            <b className="text-ink">{count(student.buys)}×</b>{' '}
                            beli ({rupiah(student.spent)}) ·{' '}
                            <b className="text-ink">{count(student.sells)}×</b>{' '}
                            jual ({rupiah(student.sold)})
                        </p>
                        <p className="text-xs font-medium text-subtle tabular-nums">
                            {[
                                student.class ?? 'Belum punya kelas',
                                isAdmin && student.department,
                                `${count(student.reviews)} ulasan`,
                                student.last_at &&
                                    `terakhir ${formatActivityDate(student.last_at).toLowerCase()}`,
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                    </li>
                ))}
            </ul>

            <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-[13px]">
                    <thead>
                        <tr className="h-[34px] text-left text-[11px] font-bold text-subtle uppercase [&_th]:bg-canvas [&_th]:px-1.5 [&_th]:whitespace-nowrap">
                            <th className="rounded-l-full !pl-3.5">Siswa</th>
                            <th>Kelas</th>
                            {isAdmin && <th>Jurusan</th>}
                            <th className="text-right">Beli</th>
                            <th className="text-right">Jual</th>
                            <th className="text-right">Total</th>
                            <th className="text-right">Ulasan</th>
                            <th className="!pl-4">Transaksi terakhir</th>
                            <th className="rounded-r-full !pr-3.5">
                                <span className="sr-only">Aksi</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {students.map((student) => (
                            <tr
                                key={student.key}
                                className="h-[62px] border-b border-line [&_td]:px-1.5"
                            >
                                <td className="!pl-3.5">
                                    <Name
                                        student={student}
                                        url={urlOf(student)}
                                    />
                                </td>
                                <td className="font-medium whitespace-nowrap text-ink">
                                    {student.class ?? '–'}
                                </td>
                                {isAdmin && (
                                    <td className="font-semibold whitespace-nowrap text-ink">
                                        {student.department ?? '–'}
                                    </td>
                                )}
                                <Count
                                    count={student.buys}
                                    amount={student.spent}
                                />
                                <Count
                                    count={student.sells}
                                    amount={student.sold}
                                />
                                <td className="text-right text-[15px] font-extrabold text-brand tabular-nums">
                                    {count(student.total)}
                                </td>
                                <td className="text-right font-semibold text-ink tabular-nums">
                                    {count(student.reviews)}
                                </td>
                                <td className="!pl-4 font-medium whitespace-nowrap text-subtle tabular-nums">
                                    {formatActivityDate(student.last_at)}
                                </td>
                                <td className="!pr-3.5">
                                    <Actions student={student} {...props} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
}

function Name({ student, url }: { student: StudentRow; url?: string }) {
    return (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span
                aria-hidden="true"
                className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-xs font-extrabold text-brand"
            >
                {initialsOf(student.name)}
            </span>
            <div className="min-w-0">
                {url ? (
                    <Link
                        href={url}
                        className="block truncate text-[13px] font-bold text-ink hover:underline focus-visible:underline focus-visible:outline-none"
                    >
                        {student.name}
                    </Link>
                ) : (
                    <p className="truncate text-[13px] font-bold text-ink">
                        {student.name}
                    </p>
                )}
                <p className="truncate text-xs font-medium text-subtle">
                    {[
                        student.identity_number &&
                            `NIS ${student.identity_number}`,
                        student.user_id === null && 'belum aktivasi',
                    ]
                        .filter(Boolean)
                        .join(' · ') || 'Tanpa NIS'}
                </p>
            </div>
        </div>
    );
}

function Count({ count: times, amount }: { count: number; amount: number }) {
    return (
        <td className="text-right whitespace-nowrap tabular-nums">
            <p className="font-bold text-ink">{count(times)}×</p>
            <p className="text-xs font-medium text-subtle">{rupiah(amount)}</p>
        </td>
    );
}

const actionClass =
    'grid size-9 shrink-0 place-items-center rounded-full bg-canvas text-ink transition-colors hover:bg-line focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none lg:size-8';

function Actions({
    student,
    isAdmin,
    urlOf,
    onExport,
}: Omit<Props, 'students'> & { student: StudentRow }) {
    const url = urlOf(student);

    // Nothing to look at before they have an account.
    if (!url && !isAdmin) {
        return null;
    }

    return (
        <div className="flex shrink-0 justify-end gap-1">
            {url && (
                <Link
                    href={url}
                    aria-label={`Lihat aktivitas ${student.name}`}
                    className={actionClass}
                >
                    <Eye className="size-[15px]" aria-hidden="true" />
                </Link>
            )}
            <DropdownMenu>
                <DropdownMenuTrigger
                    aria-label={`Menu ${student.name}`}
                    className={cn(actionClass, 'data-[state=open]:bg-line')}
                >
                    <Ellipsis className="size-[15px]" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    {url && (
                        <>
                            <DropdownMenuItem asChild>
                                <Link href={urlOf(student, 'buy') ?? url}>
                                    <ShoppingBag aria-hidden="true" />
                                    Lihat pembelian
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                                <Link href={urlOf(student, 'sell') ?? url}>
                                    <Store aria-hidden="true" />
                                    Lihat penjualan
                                </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onSelect={() => onExport(student)}
                            >
                                <Download aria-hidden="true" />
                                Ekspor transaksi
                            </DropdownMenuItem>
                        </>
                    )}
                    {isAdmin && (
                        <DropdownMenuItem asChild>
                            <Link
                                href={`/admin/users?q=${encodeURIComponent(student.identity_number ?? student.name)}`}
                            >
                                <UserRound aria-hidden="true" />
                                Buka di Pengguna
                            </Link>
                        </DropdownMenuItem>
                    )}
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    );
}
