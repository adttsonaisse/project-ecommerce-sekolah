import { Head, router } from '@inertiajs/react';
import { Search, UserPlus, Users } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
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
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatusBadge
    
    
} from '@/components/workspace';
import type {PaginationLinkItem, StatusTone} from '@/components/workspace';

type AdminUser = {
    id: number;
    name: string;
    email: string;
    role: { code: string; label: string };
    products_count: number;
    orders_count: number;
    created_at: string | null;
};

type Props = {
    users: {
        data: AdminUser[];
        links?: PaginationLinkItem[];
        prev_page_url?: string | null;
        next_page_url?: string | null;
        current_page?: number;
        last_page?: number;
        from: number | null;
        to: number | null;
        total: number;
    };
    roles: { code: string; name: string }[];
    filters: { q: string; role: string };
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

export default function AdminUsersIndex({ users, roles, filters }: Props) {
    const [q, setQ] = useState(filters.q);
    const [role, setRole] = useState(filters.role || '');

    const submitFilters = (event: React.FormEvent) => {
        event.preventDefault();
        router.get(
            '/admin/users',
            Object.fromEntries(
                Object.entries({
                    q,
                    role: role === 'all' ? '' : role,
                }).filter(([, value]) => value),
            ),
            { preserveState: true, replace: true },
        );
    };

    return (
        <>
            <Head title="Pengguna Admin" />
            <WorkspacePage>
                <WorkspaceHeader
                    title="Daftar Pengguna"
                    description={`Pantau akun, peran, dan ringkasan aktivitas pengguna (${users.total} akun).`}
                    actions={
                        <WorkspaceHeaderLinkButton
                            href="/admin/users/create-admin-jurusan"
                            variant="default"
                        >
                            <UserPlus className="size-4" aria-hidden="true" />
                            Buat Admin Jurusan
                        </WorkspaceHeaderLinkButton>
                    }
                />

                <WorkspaceFilterBar onSubmit={submitFilters}>
                    <div className="grid gap-3 lg:grid-cols-[1fr_12rem_auto]">
                        <div className="relative">
                            <Label htmlFor="search-users" className="sr-only">
                                Cari pengguna
                            </Label>
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-slate-600"
                                aria-hidden="true"
                            />
                            <Input
                                id="search-users"
                                value={q}
                                onChange={(event) => setQ(event.target.value)}
                                placeholder="Nama atau alamat email..."
                                className="pl-10"
                            />
                        </div>
                        <Select value={role} onValueChange={setRole}>
                            <SelectTrigger
                                aria-label="Filter peran pengguna"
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
                                    {roles.map((item) => (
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
                        <div className="flex gap-2">
                            <Button type="submit" className="flex-1 lg:flex-none">
                                Terapkan
                            </Button>
                            {(filters.q || filters.role) && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setQ('');
                                        setRole('');
                                        router.get('/admin/users');
                                    }}
                                >
                                    Reset
                                </Button>
                            )}
                        </div>
                    </div>
                </WorkspaceFilterBar>

                <WorkspaceSection
                    title="Akun Terdaftar"
                    description={`${users.from ?? 0} sampai ${users.to ?? 0} dari ${users.total} pengguna`}
                    noPadding
                >
                    {users.data.length === 0 ? (
                        <div className="p-4 sm:p-5">
                            <WorkspaceEmptyState
                                icon={Users}
                                title="Pengguna tidak ditemukan"
                                description="Coba ubah kata kunci pencarian atau pilih peran lain."
                            />
                        </div>
                    ) : (
                        <>
                            {/* Mobile Cards */}
                            <div className="divide-y divide-slate-200 md:hidden">
                                {users.data.map((user) => (
                                    <div key={user.id} className="space-y-2.5 p-4">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="font-heading font-bold text-slate-900">
                                                    {user.name}
                                                </p>
                                                <p className="truncate text-xs text-slate-600">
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
                                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                                            <div>
                                                <p className="text-slate-600">
                                                    Produk
                                                </p>
                                                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                                                    {user.products_count}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-slate-600">
                                                    Pesanan
                                                </p>
                                                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                                                    {user.orders_count}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className="text-slate-600">
                                                    Terdaftar
                                                </p>
                                                <p className="mt-0.5 font-semibold text-slate-900">
                                                    {formatDate(
                                                        user.created_at,
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden md:block">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Pengguna</TableHead>
                                            <TableHead>Peran</TableHead>
                                            <TableHead>Produk</TableHead>
                                            <TableHead>Pesanan</TableHead>
                                            <TableHead>Terdaftar</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {users.data.map((user) => (
                                            <TableRow key={user.id}>
                                                <TableCell>
                                                    <p className="font-semibold text-slate-900">
                                                        {user.name}
                                                    </p>
                                                    <p className="text-xs text-slate-600">
                                                        {user.email}
                                                    </p>
                                                </TableCell>
                                                <TableCell>
                                                    <WorkspaceStatusBadge
                                                        tone={
                                                            roleToneMap[
                                                                user.role.code
                                                            ] ?? 'neutral'
                                                        }
                                                        label={user.role.label}
                                                    />
                                                </TableCell>
                                                <TableCell className="tabular-nums">
                                                    {user.products_count}
                                                </TableCell>
                                                <TableCell className="tabular-nums">
                                                    {user.orders_count}
                                                </TableCell>
                                                <TableCell className="text-slate-600">
                                                    {formatDate(
                                                        user.created_at,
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
                    links={users.links}
                    prevUrl={users.prev_page_url}
                    nextUrl={users.next_page_url}
                    currentPage={users.current_page}
                    lastPage={users.last_page}
                    from={users.from}
                    to={users.to}
                    total={users.total}
                    itemLabel="pengguna"
                />
            </WorkspacePage>
        </>
    );
}

AdminUsersIndex.layout = {
    breadcrumbs: [{ title: 'Pengguna', href: '/admin/users' }],
};
