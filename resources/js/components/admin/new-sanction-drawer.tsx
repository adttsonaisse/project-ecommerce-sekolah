import { useForm } from '@inertiajs/react';
import {
    Gavel,
    Info,
    MessageSquareOff,
    PackageX,
    Search,
    ShoppingCart,
    Store,
    UserX,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
    ModalChoice,
    ModalChoices,
    ModalGroup,
    ModalHead,
    ModalNotice,
    ModalPill,
    OTHER_REASON,
    joinReason,
} from '@/components/ui/modal-kit';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { avatarTone, initialsOf } from '@/lib/avatar-tone';
import { store as storeSanction } from '@/routes/admin/sanctions';

type UserOption = { id: number; name: string; email: string };
type Role = 'buyer' | 'seller';
type SanctionOption = {
    type: string;
    title: string;
    description: string;
    icon: LucideIcon;
    impact: string;
};

const PERMANENT: SanctionOption = {
    type: 'permanent_ban',
    title: 'Blokir permanen',
    description: 'Tidak bisa masuk atau belanja',
    icon: UserX,
    impact: 'Akun ini langsung dikeluarkan dan tidak bisa masuk sampai sanksinya dicabut.',
};

const SANCTIONS: Record<Role, SanctionOption[]> = {
    seller: [
        {
            type: 'selling_suspension',
            title: 'Suspensi toko',
            description: 'Produk disembunyikan, tanpa pesanan baru',
            icon: Store,
            impact: 'Pesanan yang sudah berjalan tetap dilanjutkan dan bisa diterima pembeli.',
        },
        {
            type: 'listing_ban',
            title: 'Blokir produk',
            description: 'Tidak bisa mengelola produk',
            icon: PackageX,
            impact: 'Produk yang sudah tayang tetap bisa dibeli, tapi tidak bisa diubah atau ditambah.',
        },
        PERMANENT,
    ],
    buyer: [
        {
            type: 'checkout_ban',
            title: 'Blokir checkout',
            description: 'Tidak bisa membuat pesanan',
            icon: ShoppingCart,
            impact: 'Pesanan yang sudah dibuat tetap dilanjutkan.',
        },
        {
            type: 'review_ban',
            title: 'Blokir ulasan',
            description: 'Tidak bisa memberi ulasan',
            icon: MessageSquareOff,
            impact: 'Pembeli tetap bisa belanja seperti biasa.',
        },
        PERMANENT,
    ],
};

const REASONS: Record<Role, string[]> = {
    seller: [
        'Pesanan sering terlambat',
        'Produk menyesatkan atau palsu',
        'Menjual barang terlarang',
        'Penipuan',
        OTHER_REASON,
    ],
    buyer: [
        'Sering membatalkan pesanan',
        'Tidak membayar atau mengambil pesanan',
        'Ulasan kasar atau palsu',
        'Penipuan',
        OTHER_REASON,
    ],
};

const DAYS = [3, 7, 14, 30];

/** The local date `days` from now, as date inputs write it. */
function dateAfter(days: number) {
    const date = new Date();
    date.setDate(date.getDate() + days);

    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 10);
}

/** SmeCart "Sanctions · New Sanction". */
export function NewSanctionDrawer({
    open,
    onOpenChange,
    buyers,
    sellers,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    buyers: UserOption[];
    sellers: UserOption[];
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent variant="drawer">
                <NewSanctionBody
                    users={{ buyer: buyers, seller: sellers }}
                    onDone={() => onOpenChange(false)}
                />
            </DialogContent>
        </Dialog>
    );
}

function NewSanctionBody({
    users,
    onDone,
}: {
    users: Record<Role, UserOption[]>;
    onDone: () => void;
}) {
    const [role, setRole] = useState<Role>('seller');
    const [user, setUser] = useState<UserOption>();
    const [q, setQ] = useState('');
    const [type, setType] = useState(SANCTIONS.seller[0].type);
    const [duration, setDuration] = useState<number | 'none' | 'custom'>(7);
    const [customDate, setCustomDate] = useState('');
    const [reason, setReason] = useState(REASONS.seller[0]);
    const [note, setNote] = useState('');
    const form = useForm({ user_id: 0 });
    const errors = form.errors as Record<string, string | undefined>;

    const sanction =
        SANCTIONS[role].find((option) => option.type === type) ?? PERMANENT;
    const permanent = sanction.type === PERMANENT.type;
    const endDate =
        permanent || duration === 'none'
            ? null
            : duration === 'custom'
              ? customDate
              : dateAfter(duration);
    const keyword = q.trim().toLowerCase();
    const matches = users[role]
        .filter((option) =>
            `${option.name} ${option.email}`.toLowerCase().includes(keyword),
        )
        .slice(0, 5);
    const fullReason = joinReason(reason, note);

    const changeRole = (next: Role) => {
        setRole(next);
        setUser(undefined);
        setQ('');
        setType(SANCTIONS[next][0].type);
        setReason(REASONS[next][0]);
    };

    const submit = () => {
        form.transform(() => ({
            user_id: user?.id,
            type: sanction.type,
            reason: fullReason,
            // The server runs on UTC; send the exact moment, not the clock face.
            ends_at: endDate
                ? new Date(`${endDate}T23:59:00`).toISOString()
                : null,
        }));
        form.post(storeSanction.url(), {
            preserveScroll: true,
            onSuccess: onDone,
        });
    };

    return (
        <>
            <ModalHead icon={Gavel} tone="danger">
                <DialogTitle>Sanksi baru</DialogTitle>
                <DialogDescription>
                    Pengguna langsung diberi tahu di aplikasi
                </DialogDescription>
            </ModalHead>

            <ModalGroup label="Siapa">
                {user ? (
                    <div className="flex items-center gap-3 rounded-[20px] border border-line px-3.5 py-3">
                        <UserAvatar user={user} />
                        <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-bold text-ink">
                                {user.name}
                            </span>
                            <span className="block truncate text-xs font-medium text-subtle">
                                {role === 'seller' ? 'Penjual' : 'Pembeli'} ·{' '}
                                {user.email}
                            </span>
                        </span>
                        <button
                            type="button"
                            onClick={() => setUser(undefined)}
                            className="rounded-full text-[13px] font-bold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35"
                        >
                            Ganti
                        </button>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-center gap-2">
                            <ModalPill
                                tone="ink"
                                selected={role === 'seller'}
                                onClick={() => changeRole('seller')}
                            >
                                Penjual
                            </ModalPill>
                            <ModalPill
                                tone="ink"
                                selected={role === 'buyer'}
                                onClick={() => changeRole('buyer')}
                            >
                                Pembeli
                            </ModalPill>
                        </div>
                        <div className="relative">
                            <Search
                                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle"
                                aria-hidden="true"
                            />
                            <Input
                                type="search"
                                value={q}
                                onChange={(event) => setQ(event.target.value)}
                                placeholder="Cari nama atau email"
                                aria-label="Cari pengguna"
                                className="h-11 pl-10"
                            />
                        </div>
                        <ul className="flex flex-col rounded-[20px] border border-line p-1.5">
                            {matches.map((option) => (
                                <li key={option.id}>
                                    <button
                                        type="button"
                                        onClick={() => setUser(option)}
                                        className="flex w-full items-center gap-3 rounded-[14px] px-2.5 py-2 text-left transition-colors outline-none hover:bg-canvas focus-visible:bg-canvas"
                                    >
                                        <UserAvatar user={option} />
                                        <span className="min-w-0">
                                            <span className="block truncate text-[13px] font-bold text-ink">
                                                {option.name}
                                            </span>
                                            <span className="block truncate text-xs font-medium text-subtle">
                                                {option.email}
                                            </span>
                                        </span>
                                    </button>
                                </li>
                            ))}
                            {matches.length === 0 && (
                                <li className="px-3 py-5 text-center text-xs font-medium text-subtle">
                                    Pengguna tidak ditemukan.
                                </li>
                            )}
                        </ul>
                    </>
                )}
                <InputError message={errors.user_id} />
            </ModalGroup>

            <div>
                <ModalChoices label="Sanksi" columns={2}>
                    {SANCTIONS[role].map((option) => (
                        <ModalChoice
                            key={option.type}
                            name="sanction-type"
                            value={option.type}
                            checked={option.type === type}
                            onChange={setType}
                            title={option.title}
                            description={option.description}
                            icon={option.icon}
                        />
                    ))}
                </ModalChoices>
                <InputError message={errors.type} />
            </div>

            {!permanent && (
                <ModalGroup label="Durasi">
                    <div className="flex flex-wrap gap-2">
                        {DAYS.map((days) => (
                            <ModalPill
                                key={days}
                                tone="ink"
                                selected={duration === days}
                                onClick={() => setDuration(days)}
                            >
                                {days} hari
                            </ModalPill>
                        ))}
                        <ModalPill
                            tone="ink"
                            selected={duration === 'none'}
                            onClick={() => setDuration('none')}
                        >
                            Sampai dicabut
                        </ModalPill>
                        <ModalPill
                            tone="ink"
                            selected={duration === 'custom'}
                            onClick={() => setDuration('custom')}
                        >
                            Pilih tanggal
                        </ModalPill>
                    </div>
                    {duration === 'custom' && (
                        <Input
                            type="date"
                            value={customDate}
                            min={dateAfter(1)}
                            onChange={(event) =>
                                setCustomDate(event.target.value)
                            }
                            aria-label="Tanggal berakhir"
                            className="h-11"
                        />
                    )}
                    {endDate && (
                        <p className="text-xs font-medium text-subtle">
                            Berakhir{' '}
                            {new Intl.DateTimeFormat('id-ID', {
                                weekday: 'short',
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                            }).format(new Date(`${endDate}T00:00`))}{' '}
                            pukul 23.59
                        </p>
                    )}
                    <InputError message={errors.ends_at} />
                </ModalGroup>
            )}

            <ModalGroup label="Alasan">
                <Select value={reason} onValueChange={setReason}>
                    <SelectTrigger
                        aria-label="Alasan sanksi"
                        className="h-11 w-full"
                    >
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {REASONS[role].map((option) => (
                            <SelectItem key={option} value={option}>
                                {option}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
                <textarea
                    data-slot="textarea"
                    value={note}
                    maxLength={900}
                    onChange={(event) => setNote(event.target.value)}
                    placeholder="Jelaskan apa yang terjadi supaya pengguna paham"
                    aria-label="Penjelasan"
                    className="min-h-[84px] w-full shrink-0 resize-none rounded-[20px] border border-line bg-white px-4 py-3 text-[13px] leading-5 font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
                />
                <InputError message={errors.reason} />
            </ModalGroup>

            <ModalNotice icon={Info} className="mt-auto">
                {sanction.impact}
            </ModalNotice>

            <DialogFooter className="mt-0">
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button
                    type="button"
                    variant="destructive"
                    onClick={submit}
                    disabled={
                        !user ||
                        fullReason === '' ||
                        (duration === 'custom' && !permanent && !customDate) ||
                        form.processing
                    }
                >
                    {form.processing ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Gavel className="size-4" aria-hidden="true" />
                    )}
                    {sanction.title}
                    {!permanent &&
                        typeof duration === 'number' &&
                        ` ${duration} hari`}
                </Button>
            </DialogFooter>
        </>
    );
}

function UserAvatar({ user }: { user: UserOption }) {
    const tone = avatarTone(user.id);

    return (
        <span
            className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-extrabold"
            style={{ backgroundColor: tone.background, color: tone.color }}
            aria-hidden="true"
        >
            {initialsOf(user.name)}
        </span>
    );
}
