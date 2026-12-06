import { Form, Head, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Ban,
    Clock3,
    Gavel,
    Inbox,
    RotateCcw,
    SearchX,
    Settings2,
    ShieldAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Combobox,
    ComboboxContent,
    ComboboxEmpty,
    ComboboxInput,
    ComboboxItem,
    ComboboxList,
} from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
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
import { Textarea } from '@/components/ui/textarea';
import {
    WorkspaceEmptyState,
    WorkspaceFlashBanner,
    WorkspaceHeader,
    WorkspacePage,
    WorkspacePagination,
    WorkspaceSection,
    WorkspaceStatCard,
    WorkspaceStatGrid,
    WorkspaceStatusBadge,
} from '@/components/workspace';

type CodeLabel = { code: string; label: string };

type SanctionRow = {
    id: number;
    type: CodeLabel;
    status: CodeLabel;
    reason: string | null;
    issued_by: string;
    starts_at: string;
    ends_at: string | null;
    is_expired: boolean;
    can_lift: boolean;
    user: { id: number; name: string; email: string };
};

type ViolationRow = {
    id: number;
    type: CodeLabel;
    points: number;
    description: string | null;
    occurred_at: string;
    order_id: number | null;
    order_code: string | null;
    buyer: { id: number; name: string; email: string };
};

type SellerViolationRow = {
    id: number;
    type: CodeLabel;
    points: number;
    description: string | null;
    occurred_at: string;
    order_id: number | null;
    order_code: string | null;
    product_name: string | null;
    seller: { id: number; name: string; email: string };
};

type UserOption = { id: number; name: string; email: string };

type SanctionSettings = {
    window_days: number;
    warning_points: number;
    receipt_force_complete_count: number;
};

type SellerSanctionSettings = {
    window_days: number;
    warning_points: number;
    payment_confirm_sla_hours: number;
};

type Paginated<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links?: Array<{ url: string | null; label: string; active: boolean }>;
    next_page_url?: string | null;
    prev_page_url?: string | null;
};

type Props = {
    sanctions: Paginated<SanctionRow>;
    violations: Paginated<ViolationRow>;
    seller_violations: Paginated<SellerViolationRow>;
    buyers: UserOption[];
    sellers: UserOption[];
    settings: SanctionSettings;
    seller_settings: SellerSanctionSettings;
    violation_types: Array<CodeLabel & { points: number }>;
    seller_violation_types: Array<CodeLabel & { points: number }>;
};

const formatDate = (value: string) =>
    new Date(value).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });

const sanctionTypeTone = (
    code: string,
): 'warning' | 'danger' | 'info' | 'neutral' => {
    switch (code) {
        case 'warning':
            return 'warning';
        case 'selling_suspension':
            return 'info';
        case 'checkout_ban':
        case 'review_ban':
        case 'listing_ban':
        default:
            return 'danger';
    }
};

export default function AdminSanctions({
    sanctions,
    violations,
    seller_violations,
    buyers,
    sellers,
    settings,
    seller_settings,
    violation_types,
    seller_violation_types,
}: Props) {
    const { flash } = usePage().props;

    type Role = 'buyer' | 'seller';

    const [role, setRole] = useState<Role>('buyer');
    const [userQuery, setUserQuery] = useState('');
    const [selectedUserId, setSelectedUserId] = useState<string>('');

    const userPool: UserOption[] = role === 'seller' ? sellers : buyers;
    const selectedUser = useMemo(
        () => userPool.find((u) => String(u.id) === selectedUserId) ?? null,
        [userPool, selectedUserId],
    );

    const filteredUsers = useMemo(() => {
        const q = userQuery.trim().toLowerCase();

        if (!q) {
            return userPool;
        }

        return userPool.filter((u) =>
            `${u.name} ${u.email}`.toLowerCase().includes(q),
        );
    }, [userPool, userQuery]);

    const sanctionsTotal = sanctions.total ?? sanctions.data.length;
    const violationsTotal = violations.total ?? violations.data.length;
    const sellerViolationsTotal =
        seller_violations.total ?? seller_violations.data.length;

    const handleRoleChange = (next: Role) => {
        if (next === role) {
            return;
        }

        setRole(next);
        setSelectedUserId('');
        setUserQuery('');
    };

    return (
        <WorkspacePage>
            <Head title="Sanksi Buyer & Seller" />

            <WorkspaceHeader
                title="Sanksi Buyer & Seller"
                description="Pantau pelanggaran buyer dan seller, berikan sanksi manual, dan atur ambang peringatan otomatis sesuai kebijakan toko."
            />

            <WorkspaceFlashBanner
                success={flash?.success}
                error={flash?.error}
            />

            <WorkspaceStatGrid columns={3}>
                <WorkspaceStatCard
                    label="Sanksi Tercatat"
                    value={sanctionsTotal}
                    hint="Aktif, kedaluwarsa, dan dicabut"
                    icon={<Ban className="size-4" />}
                    tone={sanctionsTotal > 0 ? 'danger' : 'default'}
                />
                <WorkspaceStatCard
                    label="Pelanggaran Buyer"
                    value={violationsTotal}
                    hint={`Ambang warning ${settings.warning_points} poin / ${settings.window_days} hari`}
                    icon={<Gavel className="size-4" />}
                    tone={violationsTotal > 0 ? 'warning' : 'default'}
                />
                <WorkspaceStatCard
                    label="Pelanggaran Seller"
                    value={sellerViolationsTotal}
                    hint={`Ambang warning ${seller_settings.warning_points} poin / ${seller_settings.window_days} hari`}
                    icon={<ShieldAlert className="size-4" />}
                    tone={sellerViolationsTotal > 0 ? 'warning' : 'default'}
                />
            </WorkspaceStatGrid>

            <WorkspaceSection
                title="Daftar Sanksi"
                description="Peringatan dibuat otomatis saat ambang tercapai. Ban dapat dicabut kapan saja oleh admin."
                headerAction={
                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                        {sanctions.from ?? 0}-{sanctions.to ?? 0} dari{' '}
                        {sanctionsTotal}
                    </span>
                }
                noPadding
            >
                {sanctions.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<Inbox className="size-5" />}
                        title="Belum ada sanksi"
                        description="Saat ambang peringatan tercapai, sistem akan membuat sanksi otomatis. Anda juga bisa memberi sanksi manual di bawah."
                    />
                ) : (
                    <>
                        <div className="hidden md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            User
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Sanksi
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Status
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Mulai
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Berakhir
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Diberikan oleh
                                        </TableHead>
                                        <TableHead className="px-5 text-right">
                                            Aksi
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {sanctions.data.map((sanction) => (
                                        <TableRow key={sanction.id}>
                                            <TableCell className="px-5">
                                                <div className="font-medium text-slate-900">
                                                    {sanction.user.name}
                                                </div>
                                                <div className="text-xs text-slate-600">
                                                    {sanction.user.email}
                                                </div>
                                            </TableCell>
                                            <TableCell className="max-w-xs px-5">
                                                <WorkspaceStatusBadge
                                                    tone={sanctionTypeTone(
                                                        sanction.type.code,
                                                    )}
                                                    label={sanction.type.label}
                                                />
                                                {sanction.reason && (
                                                    <p
                                                        className="mt-1 truncate text-xs text-slate-600"
                                                        title={sanction.reason}
                                                    >
                                                        {sanction.reason}
                                                    </p>
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5">
                                                {sanction.status.code ===
                                                'active' ? (
                                                    <WorkspaceStatusBadge
                                                        tone={
                                                            sanction.is_expired
                                                                ? 'neutral'
                                                                : 'success'
                                                        }
                                                        label={
                                                            sanction.is_expired
                                                                ? 'Kedaluwarsa'
                                                                : sanction
                                                                      .status
                                                                      .label
                                                        }
                                                    />
                                                ) : (
                                                    <WorkspaceStatusBadge
                                                        tone="neutral"
                                                        label={
                                                            sanction.status
                                                                .label
                                                        }
                                                    />
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5 text-sm whitespace-nowrap text-slate-700">
                                                {formatDate(sanction.starts_at)}
                                            </TableCell>
                                            <TableCell className="px-5 text-sm whitespace-nowrap text-slate-700">
                                                {sanction.ends_at
                                                    ? formatDate(
                                                          sanction.ends_at,
                                                      )
                                                    : 'Sebelum dicabut'}
                                            </TableCell>
                                            <TableCell className="px-5 text-sm text-slate-700">
                                                {sanction.issued_by}
                                            </TableCell>
                                            <TableCell className="px-5 text-right">
                                                {sanction.can_lift ? (
                                                    <Form
                                                        action={`/admin/sanctions/${sanction.id}/lift`}
                                                        method="post"
                                                        disableWhileProcessing
                                                    >
                                                        {({ processing }) => (
                                                            <Button
                                                                type="submit"
                                                                variant="outline"
                                                                size="sm"
                                                                className="min-h-11 rounded-md sm:min-h-9"
                                                                disabled={
                                                                    processing
                                                                }
                                                            >
                                                                {processing ? (
                                                                    <Spinner className="size-3.5" />
                                                                ) : (
                                                                    <RotateCcw className="size-3.5" />
                                                                )}
                                                                Cabut
                                                            </Button>
                                                        )}
                                                    </Form>
                                                ) : (
                                                    <span className="text-xs text-slate-600">
                                                        -
                                                    </span>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="divide-y divide-slate-200 md:hidden">
                            {sanctions.data.map((sanction) => (
                                <div
                                    key={`m-${sanction.id}`}
                                    className="space-y-3 p-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-slate-900">
                                                {sanction.user.name}
                                            </p>
                                            <p className="truncate text-xs text-slate-600">
                                                {sanction.user.email}
                                            </p>
                                        </div>
                                        <WorkspaceStatusBadge
                                            tone={
                                                sanction.status.code ===
                                                'active'
                                                    ? sanction.is_expired
                                                        ? 'neutral'
                                                        : 'success'
                                                    : 'neutral'
                                            }
                                            label={
                                                sanction.status.code ===
                                                    'active' &&
                                                sanction.is_expired
                                                    ? 'Kedaluwarsa'
                                                    : sanction.status.label
                                            }
                                        />
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <WorkspaceStatusBadge
                                            tone={sanctionTypeTone(
                                                sanction.type.code,
                                            )}
                                            label={sanction.type.label}
                                        />
                                        <span className="text-xs text-slate-600">
                                            Oleh {sanction.issued_by}
                                        </span>
                                    </div>

                                    {sanction.reason && (
                                        <p className="text-xs leading-relaxed text-slate-600">
                                            {sanction.reason}
                                        </p>
                                    )}

                                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                                        <div>
                                            <span className="block font-medium text-slate-700">
                                                Mulai
                                            </span>
                                            {formatDate(sanction.starts_at)}
                                        </div>
                                        <div>
                                            <span className="block font-medium text-slate-700">
                                                Berakhir
                                            </span>
                                            {sanction.ends_at
                                                ? formatDate(sanction.ends_at)
                                                : 'Sebelum dicabut'}
                                        </div>
                                    </div>

                                    {sanction.can_lift && (
                                        <Form
                                            action={`/admin/sanctions/${sanction.id}/lift`}
                                            method="post"
                                            disableWhileProcessing
                                        >
                                            {({ processing }) => (
                                                <Button
                                                    type="submit"
                                                    variant="outline"
                                                    className="min-h-11 w-full rounded-md"
                                                    disabled={processing}
                                                >
                                                    {processing ? (
                                                        <Spinner className="size-4" />
                                                    ) : (
                                                        <RotateCcw className="size-4" />
                                                    )}
                                                    Cabut Sanksi
                                                </Button>
                                            )}
                                        </Form>
                                    )}
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {sanctions.data.length > 0 && (
                    <WorkspacePagination
                        links={sanctions.links}
                        prevUrl={sanctions.prev_page_url}
                        nextUrl={sanctions.next_page_url}
                        currentPage={sanctions.current_page}
                        lastPage={sanctions.last_page}
                        from={sanctions.from}
                        to={sanctions.to}
                        total={sanctions.total}
                        itemLabel="sanksi"
                    />
                )}
            </WorkspaceSection>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <WorkspaceSection
                    title="Beri Sanksi Manual"
                    description="Pilih peran, lalu blokir checkout, ulasan, produk, penjualan, atau blokir permanen."
                >
                    <Form
                        action="/admin/sanctions"
                        method="post"
                        disableWhileProcessing
                    >
                        {({ processing, errors }) => (
                            <div className="space-y-4">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="role"
                                        className="text-slate-700"
                                    >
                                        Peran{' '}
                                        <span className="font-normal text-rose-700">
                                            *
                                        </span>
                                    </Label>
                                    <Select
                                        name="role"
                                        value={role}
                                        onValueChange={(v) =>
                                            handleRoleChange(
                                                v === 'seller'
                                                    ? 'seller'
                                                    : 'buyer',
                                            )
                                        }
                                        required
                                    >
                                        <SelectTrigger
                                            id="role"
                                            className="w-full"
                                        >
                                            <SelectValue placeholder="Pilih peran" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="buyer">
                                                Buyer
                                            </SelectItem>
                                            <SelectItem value="seller">
                                                Seller
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="user-combobox"
                                        className="text-slate-700"
                                    >
                                        {role === 'seller' ? 'Seller' : 'Buyer'}{' '}
                                        <span className="font-normal text-rose-700">
                                            *
                                        </span>
                                    </Label>
                                    <Combobox
                                        value={selectedUserId || null}
                                        onValueChange={(val: string | null) => {
                                            const v = val ?? '';
                                            setSelectedUserId(v);
                                            const u = userPool.find(
                                                (x) => String(x.id) === v,
                                            );

                                            if (u) {
                                                setUserQuery(
                                                    `${u.name} (${u.email})`,
                                                );
                                            } else if (!v) {
                                                setUserQuery('');
                                            }
                                        }}
                                        inputValue={userQuery}
                                        onInputValueChange={(v: string) => {
                                            setUserQuery(v);

                                            if (selectedUserId) {
                                                const sel = userPool.find(
                                                    (x) =>
                                                        String(x.id) ===
                                                        selectedUserId,
                                                );
                                                const label = sel
                                                    ? `${sel.name} (${sel.email})`
                                                    : '';

                                                if (v !== label) {
                                                    setSelectedUserId('');
                                                }
                                            }
                                        }}
                                    >
                                        <ComboboxInput
                                            id="user-combobox"
                                            placeholder={
                                                userPool.length === 0
                                                    ? `Tidak ada ${role === 'seller' ? 'seller' : 'buyer'}`
                                                    : `Cari nama atau email ${role}...`
                                            }
                                            aria-invalid={Boolean(
                                                errors.user_id,
                                            )}
                                            aria-describedby={
                                                errors.user_id
                                                    ? 'buyer-error'
                                                    : undefined
                                            }
                                            disabled={userPool.length === 0}
                                            showClear={Boolean(
                                                selectedUserId || userQuery,
                                            )}
                                        />
                                        <ComboboxContent>
                                            <ComboboxList>
                                                {filteredUsers.length === 0 ? (
                                                    <div className="px-3 py-6 text-center">
                                                        <div className="mx-auto flex size-8 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                                                            <SearchX className="size-4" />
                                                        </div>
                                                        <p className="mt-2 text-sm font-medium text-slate-700">
                                                            {role === 'seller'
                                                                ? 'Seller'
                                                                : 'Buyer'}{' '}
                                                            tidak ditemukan
                                                        </p>
                                                        {userQuery && (
                                                            <p className="mt-1 text-xs text-slate-600">
                                                                Tidak ada hasil
                                                                untuk "
                                                                {userQuery}"
                                                            </p>
                                                        )}
                                                    </div>
                                                ) : (
                                                    filteredUsers.map(
                                                        (user) => (
                                                            <ComboboxItem
                                                                key={user.id}
                                                                value={String(
                                                                    user.id,
                                                                )}
                                                            >
                                                                <span className="flex min-w-0 flex-col text-left">
                                                                    <span className="truncate text-sm font-medium text-slate-900">
                                                                        {
                                                                            user.name
                                                                        }
                                                                    </span>
                                                                    <span className="truncate text-xs text-slate-600">
                                                                        {
                                                                            user.email
                                                                        }
                                                                    </span>
                                                                </span>
                                                            </ComboboxItem>
                                                        ),
                                                    )
                                                )}
                                            </ComboboxList>
                                            <ComboboxEmpty className="px-3 py-8 text-center text-sm text-slate-600">
                                                {role === 'seller'
                                                    ? 'Seller'
                                                    : 'Buyer'}{' '}
                                                tidak ditemukan.
                                            </ComboboxEmpty>
                                        </ComboboxContent>
                                    </Combobox>
                                    <input
                                        type="hidden"
                                        name="user_id"
                                        value={selectedUserId}
                                    />
                                    <InputError
                                        id="buyer-error"
                                        message={errors.user_id}
                                    />
                                    <p className="text-xs leading-5 text-slate-600">
                                        {userPool.length} {role} tersedia.
                                        Ketik untuk menyaring, pilih untuk
                                        mengisi.
                                    </p>
                                    {selectedUser && (
                                        <div className="flex items-center gap-2 rounded-md border border-[#BCE0FF] bg-[#EDF4FC] px-3 py-2 text-xs text-[#004999]">
                                            <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-white font-semibold text-[#004999] ring-1 ring-[#BCE0FF]">
                                                {selectedUser.name
                                                    .charAt(0)
                                                    .toUpperCase()}
                                            </span>
                                            <span className="min-w-0">
                                                <span className="font-semibold">
                                                    {selectedUser.name}
                                                </span>{' '}
                                                <span>
                                                    ({selectedUser.email})
                                                </span>{' '}
                                                terpilih
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="type"
                                        className="text-slate-700"
                                    >
                                        Jenis Sanksi{' '}
                                        <span className="font-normal text-rose-700">
                                            *
                                        </span>
                                    </Label>
                                    <Select
                                        name="type"
                                        required
                                        key={`type-${role}`}
                                    >
                                        <SelectTrigger
                                            id="type"
                                            className="w-full"
                                            aria-invalid={Boolean(errors.type)}
                                        >
                                            <SelectValue placeholder="Pilih jenis sanksi" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {role === 'seller' ? (
                                                <>
                                                    <SelectItem value="listing_ban">
                                                        Blokir Produk (tidak
                                                        bisa mengelola produk)
                                                    </SelectItem>
                                                    <SelectItem value="selling_suspension">
                                                        Suspensi Penjualan
                                                        (produk disembunyikan)
                                                    </SelectItem>
                                                    <SelectItem value="permanent_ban">
                                                        Blokir Permanen
                                                    </SelectItem>
                                                </>
                                            ) : (
                                                <>
                                                    <SelectItem value="checkout_ban">
                                                        Blokir Checkout (tidak
                                                        bisa checkout)
                                                    </SelectItem>
                                                    <SelectItem value="review_ban">
                                                        Blokir Ulasan (tidak
                                                        bisa memberi ulasan)
                                                    </SelectItem>
                                                    <SelectItem value="permanent_ban">
                                                        Blokir Permanen
                                                    </SelectItem>
                                                </>
                                            )}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={errors.type} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="ends_at"
                                        className="text-slate-700"
                                    >
                                        Berakhir Pada{' '}
                                        <span className="font-normal text-slate-600">
                                            (opsional)
                                        </span>
                                    </Label>
                                    <Input
                                        id="ends_at"
                                        name="ends_at"
                                        type="datetime-local"
                                        aria-invalid={Boolean(errors.ends_at)}
                                    />
                                    <InputError message={errors.ends_at} />
                                    <p className="text-xs text-slate-600">
                                        Kosongkan untuk sanksi sampai dicabut
                                        manual.
                                    </p>
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="reason"
                                        className="text-slate-700"
                                    >
                                        Alasan{' '}
                                        <span className="font-normal text-slate-600">
                                            (opsional)
                                        </span>
                                    </Label>
                                    <Textarea
                                        id="reason"
                                        name="reason"
                                        rows={3}
                                        placeholder="Jelaskan alasan pemberian sanksi agar pengguna memahami konteksnya..."
                                        className="min-h-20 resize-none"
                                        aria-invalid={Boolean(errors.reason)}
                                    />
                                    <InputError message={errors.reason} />
                                </div>

                                <Button
                                    type="submit"
                                    variant="destructive"
                                    className="w-full sm:w-auto"
                                    disabled={
                                        processing ||
                                        !selectedUserId ||
                                        userPool.length === 0
                                    }
                                    title={
                                        !selectedUserId
                                            ? `Pilih ${role} terlebih dahulu`
                                            : undefined
                                    }
                                >
                                    {processing ? (
                                        <Spinner className="text-white" />
                                    ) : (
                                        <Ban className="size-4" />
                                    )}
                                    Beri Sanksi
                                </Button>
                                {!selectedUserId && (
                                    <p className="text-xs text-amber-800">
                                        Pilih {role} lewat pencarian di atas
                                        untuk mengaktifkan tombol.
                                    </p>
                                )}
                            </div>
                        )}
                    </Form>
                </WorkspaceSection>

                <div className="space-y-6">
                    <WorkspaceSection
                        title="Ambang Peringatan Otomatis (Buyer)"
                        description="Peringatan dikirim otomatis saat ambang tercapai dalam periode window."
                    >
                        <Form
                            action="/admin/sanctions/settings"
                            method="put"
                            disableWhileProcessing
                        >
                            {({ processing, errors }) => (
                                <div className="space-y-4">
                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="window_days"
                                                className="text-slate-700"
                                            >
                                                Window (hari)
                                            </Label>
                                            <Input
                                                id="window_days"
                                                name="window_days"
                                                type="number"
                                                min={1}
                                                max={365}
                                                defaultValue={
                                                    settings.window_days
                                                }
                                                key={`wd-${settings.window_days}`}
                                                required
                                                aria-invalid={Boolean(
                                                    errors.window_days,
                                                )}
                                            />
                                            <InputError
                                                message={errors.window_days}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="warning_points"
                                                className="text-slate-700"
                                            >
                                                Poin Warning
                                            </Label>
                                            <Input
                                                id="warning_points"
                                                name="warning_points"
                                                type="number"
                                                min={1}
                                                max={100}
                                                defaultValue={
                                                    settings.warning_points
                                                }
                                                key={`wp-${settings.warning_points}`}
                                                required
                                                aria-invalid={Boolean(
                                                    errors.warning_points,
                                                )}
                                            />
                                            <InputError
                                                message={errors.warning_points}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="receipt_force_complete_count"
                                                className="text-slate-700"
                                            >
                                                Force-complete (x)
                                            </Label>
                                            <Input
                                                id="receipt_force_complete_count"
                                                name="receipt_force_complete_count"
                                                type="number"
                                                min={2}
                                                max={100}
                                                defaultValue={
                                                    settings.receipt_force_complete_count
                                                }
                                                key={`rf-${settings.receipt_force_complete_count}`}
                                                required
                                                aria-invalid={Boolean(
                                                    errors.receipt_force_complete_count,
                                                )}
                                            />
                                            <InputError
                                                message={
                                                    errors.receipt_force_complete_count
                                                }
                                            />
                                        </div>
                                    </div>

                                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                        <div className="text-xs font-medium text-slate-700">
                                            Bobot poin pelanggaran buyer
                                        </div>
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                            {violation_types.map((t) => (
                                                <Badge
                                                    key={t.code}
                                                    variant="outline"
                                                    className="border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                                                >
                                                    {t.label}
                                                    <span className="ml-1.5 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                                        +{t.points}
                                                    </span>
                                                </Badge>
                                            ))}
                                        </div>
                                        <p className="mt-2 text-xs leading-5 text-slate-600">
                                            Periode window menghitung akumulasi
                                            poin dalam{' '}
                                            <span className="font-medium text-slate-900">
                                                {settings.window_days} hari
                                            </span>{' '}
                                            terakhir. Warning dipicu saat
                                            mencapai{' '}
                                            <span className="font-medium text-slate-900">
                                                {settings.warning_points} poin
                                            </span>
                                            .
                                        </p>
                                    </div>

                                    <Button
                                        type="submit"
                                        className="w-full sm:w-auto"
                                        disabled={processing}
                                    >
                                        {processing ? (
                                            <Spinner className="text-white" />
                                        ) : (
                                            <Settings2 className="size-4" />
                                        )}
                                        Simpan Pengaturan
                                    </Button>
                                </div>
                            )}
                        </Form>
                    </WorkspaceSection>

                    <WorkspaceSection
                        title="Ambang Peringatan Seller"
                        description="Peringatan seller dikirim otomatis saat akumulasi poin mencapai ambang dalam periode window."
                    >
                        <Form
                            action="/admin/sanctions/seller-settings"
                            method="put"
                            disableWhileProcessing
                        >
                            {({ processing, errors }) => (
                                <div className="space-y-4">
                                    <div className="grid gap-4 sm:grid-cols-3">
                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="seller_window_days"
                                                className="text-slate-700"
                                            >
                                                Window (hari)
                                            </Label>
                                            <Input
                                                id="seller_window_days"
                                                name="window_days"
                                                type="number"
                                                min={1}
                                                max={365}
                                                defaultValue={
                                                    seller_settings.window_days
                                                }
                                                key={`swd-${seller_settings.window_days}`}
                                                required
                                                aria-invalid={Boolean(
                                                    errors.window_days,
                                                )}
                                            />
                                            <InputError
                                                message={errors.window_days}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="seller_warning_points"
                                                className="text-slate-700"
                                            >
                                                Poin Warning
                                            </Label>
                                            <Input
                                                id="seller_warning_points"
                                                name="warning_points"
                                                type="number"
                                                min={1}
                                                max={100}
                                                defaultValue={
                                                    seller_settings.warning_points
                                                }
                                                key={`swp-${seller_settings.warning_points}`}
                                                required
                                                aria-invalid={Boolean(
                                                    errors.warning_points,
                                                )}
                                            />
                                            <InputError
                                                message={errors.warning_points}
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label
                                                htmlFor="seller_payment_confirm_sla_hours"
                                                className="text-slate-700"
                                            >
                                                Konfirmasi Bayar (jam)
                                            </Label>
                                            <Input
                                                id="seller_payment_confirm_sla_hours"
                                                name="payment_confirm_sla_hours"
                                                type="number"
                                                min={1}
                                                max={720}
                                                defaultValue={
                                                    seller_settings.payment_confirm_sla_hours
                                                }
                                                key={`spc-${seller_settings.payment_confirm_sla_hours}`}
                                                required
                                                aria-invalid={Boolean(
                                                    errors.payment_confirm_sla_hours,
                                                )}
                                            />
                                            <InputError
                                                message={
                                                    errors.payment_confirm_sla_hours
                                                }
                                            />
                                        </div>
                                    </div>

                                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                                        <div className="text-xs font-medium text-slate-700">
                                            Bobot poin pelanggaran seller
                                        </div>
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                            {seller_violation_types.map((t) => (
                                                <Badge
                                                    key={t.code}
                                                    variant="outline"
                                                    className="border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                                                >
                                                    {t.label}
                                                    <span className="ml-1.5 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                                        +{t.points}
                                                    </span>
                                                </Badge>
                                            ))}
                                        </div>
                                        <p className="mt-2 text-xs leading-5 text-slate-600">
                                            Periode window menghitung akumulasi
                                            poin dalam{' '}
                                            <span className="font-medium text-slate-900">
                                                {seller_settings.window_days}{' '}
                                                hari
                                            </span>{' '}
                                            terakhir. Warning dipicu saat
                                            mencapai{' '}
                                            <span className="font-medium text-slate-900">
                                                {seller_settings.warning_points}{' '}
                                                poin
                                            </span>
                                            . Pengiriman lambat memakai SLA 48
                                            jam dan produk titipan UP Jurusan
                                            dikelola petugas piket.
                                        </p>
                                    </div>

                                    <Button
                                        type="submit"
                                        className="w-full sm:w-auto"
                                        disabled={processing}
                                    >
                                        {processing ? (
                                            <Spinner className="text-white" />
                                        ) : (
                                            <Settings2 className="size-4" />
                                        )}
                                        Simpan Pengaturan Seller
                                    </Button>
                                </div>
                            )}
                        </Form>
                    </WorkspaceSection>

                    <div className="flex gap-3 rounded-lg border border-[#BCE0FF] bg-[#EDF4FC] p-4 text-sm">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#004999]" />
                        <div className="space-y-1">
                            <h3 className="font-semibold text-[#004999]">
                                Catatan Kebijakan
                            </h3>
                            <p className="text-xs leading-5 text-slate-700">
                                Gunakan blokir sementara untuk pelanggaran
                                ringan dan blokir permanen hanya untuk kasus
                                berat. Selalu sertakan alasan yang jelas agar
                                audit tetap transparan.
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <WorkspaceSection
                title="Pelanggaran Buyer Terbaru"
                description="Catatan pelanggaran yang terekam otomatis dari aktivitas buyer sebagai dasar perhitungan ambang."
                headerAction={
                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                        {violations.from ?? 0}-{violations.to ?? 0} dari{' '}
                        {violationsTotal}
                    </span>
                }
                noPadding
            >
                {violations.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<ShieldAlert className="size-5" />}
                        title="Belum ada pelanggaran tercatat"
                        description="Semua aktivitas buyer terpantau baik. Pelanggaran baru akan muncul di sini secara otomatis."
                    />
                ) : (
                    <>
                        <div className="hidden md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            Buyer
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Pelanggaran
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Poin
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Waktu
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Pesanan
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {violations.data.map((violation) => (
                                        <TableRow key={violation.id}>
                                            <TableCell className="px-5">
                                                <div className="font-medium text-slate-900">
                                                    {violation.buyer.name}
                                                </div>
                                                <div className="text-xs text-slate-600">
                                                    {violation.buyer.email}
                                                </div>
                                            </TableCell>
                                            <TableCell className="max-w-md px-5">
                                                <div className="text-sm font-medium text-slate-800">
                                                    {violation.type.label}
                                                </div>
                                                {violation.description && (
                                                    <div
                                                        className="truncate text-xs leading-5 text-slate-600"
                                                        title={
                                                            violation.description
                                                        }
                                                    >
                                                        {violation.description}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5">
                                                <Badge className="bg-slate-900 text-xs font-bold text-white">
                                                    +{violation.points}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="px-5 text-sm whitespace-nowrap text-slate-700">
                                                {formatDate(
                                                    violation.occurred_at,
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5 text-sm">
                                                {violation.order_code ? (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-slate-200 bg-slate-50 font-mono text-xs font-medium text-slate-700"
                                                    >
                                                        {violation.order_code}
                                                    </Badge>
                                                ) : (
                                                    <span className="text-slate-600">
                                                        -
                                                    </span>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="divide-y divide-slate-200 md:hidden">
                            {violations.data.map((violation) => (
                                <div
                                    key={`vm-${violation.id}`}
                                    className="space-y-2.5 p-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-slate-900">
                                                {violation.buyer.name}
                                            </p>
                                            <p className="truncate text-xs text-slate-600">
                                                {violation.buyer.email}
                                            </p>
                                        </div>
                                        <Badge className="shrink-0 bg-slate-900 text-xs font-bold text-white">
                                            +{violation.points}
                                        </Badge>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-sm font-medium text-slate-800">
                                            {violation.type.label}
                                        </p>
                                        {violation.description && (
                                            <p className="line-clamp-2 text-xs leading-5 text-slate-600">
                                                {violation.description}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                                        <span className="inline-flex items-center gap-1">
                                            <Clock3 className="size-3.5" />
                                            {formatDate(violation.occurred_at)}
                                        </span>
                                        {violation.order_code ? (
                                            <Badge
                                                variant="outline"
                                                className="border-slate-200 bg-slate-50 font-mono text-xs font-medium text-slate-700"
                                            >
                                                {violation.order_code}
                                            </Badge>
                                        ) : (
                                            <span>Tanpa pesanan</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {violations.data.length > 0 && (
                    <WorkspacePagination
                        links={violations.links}
                        prevUrl={violations.prev_page_url}
                        nextUrl={violations.next_page_url}
                        currentPage={violations.current_page}
                        lastPage={violations.last_page}
                        from={violations.from}
                        to={violations.to}
                        total={violations.total}
                        itemLabel="pelanggaran"
                    />
                )}
            </WorkspaceSection>

            <WorkspaceSection
                title="Pelanggaran Seller Terbaru"
                description="Catatan pelanggaran yang terekam otomatis dari keterlambatan pengiriman, pembatalan, dan moderasi produk."
                headerAction={
                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                        {seller_violations.from ?? 0}-{seller_violations.to ?? 0}{' '}
                        dari {sellerViolationsTotal}
                    </span>
                }
                noPadding
            >
                {seller_violations.data.length === 0 ? (
                    <WorkspaceEmptyState
                        icon={<ShieldAlert className="size-5" />}
                        title="Belum ada pelanggaran tercatat"
                        description="Semua aktivitas seller terpantau baik. Pelanggaran baru akan muncul di sini secara otomatis."
                    />
                ) : (
                    <>
                        <div className="hidden md:block">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="px-5">
                                            Seller
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Pelanggaran
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Poin
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Waktu
                                        </TableHead>
                                        <TableHead className="px-5">
                                            Pesanan / Produk
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {seller_violations.data.map((violation) => (
                                        <TableRow key={violation.id}>
                                            <TableCell className="px-5">
                                                <div className="font-medium text-slate-900">
                                                    {violation.seller.name}
                                                </div>
                                                <div className="text-xs text-slate-600">
                                                    {violation.seller.email}
                                                </div>
                                            </TableCell>
                                            <TableCell className="max-w-md px-5">
                                                <div className="text-sm font-medium text-slate-800">
                                                    {violation.type.label}
                                                </div>
                                                {violation.description && (
                                                    <div
                                                        className="truncate text-xs leading-5 text-slate-600"
                                                        title={
                                                            violation.description
                                                        }
                                                    >
                                                        {violation.description}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5">
                                                <Badge className="bg-slate-900 text-xs font-bold text-white">
                                                    +{violation.points}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="px-5 text-sm whitespace-nowrap text-slate-700">
                                                {formatDate(
                                                    violation.occurred_at,
                                                )}
                                            </TableCell>
                                            <TableCell className="px-5 text-sm">
                                                {violation.order_code ? (
                                                    <Badge
                                                        variant="outline"
                                                        className="border-slate-200 bg-slate-50 font-mono text-xs font-medium text-slate-700"
                                                    >
                                                        {violation.order_code}
                                                    </Badge>
                                                ) : violation.product_name ? (
                                                    <span className="text-xs text-slate-700">
                                                        {violation.product_name}
                                                    </span>
                                                ) : (
                                                    <span className="text-slate-600">
                                                        -
                                                    </span>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="divide-y divide-slate-200 md:hidden">
                            {seller_violations.data.map((violation) => (
                                <div
                                    key={`svm-${violation.id}`}
                                    className="space-y-2.5 p-4"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="truncate text-sm font-semibold text-slate-900">
                                                {violation.seller.name}
                                            </p>
                                            <p className="truncate text-xs text-slate-600">
                                                {violation.seller.email}
                                            </p>
                                        </div>
                                        <Badge className="shrink-0 bg-slate-900 text-xs font-bold text-white">
                                            +{violation.points}
                                        </Badge>
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-sm font-medium text-slate-800">
                                            {violation.type.label}
                                        </p>
                                        {violation.description && (
                                            <p className="line-clamp-2 text-xs leading-5 text-slate-600">
                                                {violation.description}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                                        <span className="inline-flex items-center gap-1">
                                            <Clock3 className="size-3.5" />
                                            {formatDate(violation.occurred_at)}
                                        </span>
                                        {violation.order_code ? (
                                            <Badge
                                                variant="outline"
                                                className="border-slate-200 bg-slate-50 font-mono text-xs font-medium text-slate-700"
                                            >
                                                {violation.order_code}
                                            </Badge>
                                        ) : violation.product_name ? (
                                            <Badge
                                                variant="outline"
                                                className="border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
                                            >
                                                {violation.product_name}
                                            </Badge>
                                        ) : (
                                            <span>Tanpa pesanan</span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </>
                )}

                {seller_violations.data.length > 0 && (
                    <WorkspacePagination
                        links={seller_violations.links}
                        prevUrl={seller_violations.prev_page_url}
                        nextUrl={seller_violations.next_page_url}
                        currentPage={seller_violations.current_page}
                        lastPage={seller_violations.last_page}
                        from={seller_violations.from}
                        to={seller_violations.to}
                        total={seller_violations.total}
                        itemLabel="pelanggaran"
                    />
                )}
            </WorkspaceSection>
        </WorkspacePage>
    );
}

AdminSanctions.layout = {
    breadcrumbs: [
        {
            title: 'Sanksi Buyer & Seller',
            href: '/admin/sanctions',
        },
    ],
};
