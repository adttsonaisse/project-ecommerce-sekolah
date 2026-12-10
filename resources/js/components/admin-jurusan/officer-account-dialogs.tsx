import { router } from '@inertiajs/react';
import {
    Check,
    CircleAlert,
    Copy,
    Info,
    KeyRound,
    LogOut,
    Monitor,
    OctagonAlert,
    Phone,
    Smartphone,
    Store,
    UserPen,
    UserX,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import {
    ModalChoice,
    ModalChoices,
    ModalField,
    ModalHead,
    ModalNotice,
    ModalToggle,
    modalInputClass,
} from '@/components/ui/modal-kit';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import {
    deactivate,
    password,
    sessions as listSessions,
    signOut,
    update,
} from '@/routes/admin-jurusan/officers';

export type PicketFeature = 'pos' | 'receiving' | 'refunds';

export const PICKET_FEATURES: {
    key: PicketFeature;
    title: string;
    description: string;
}[] = [
    {
        key: 'pos',
        title: 'Kasir POS',
        description: 'Catat penjualan langsung dan cetak struk',
    },
    {
        key: 'receiving',
        title: 'Terima barang',
        description: 'Catat dan kembalikan barang titipan',
    },
    {
        key: 'refunds',
        title: 'Batalkan pesanan',
        description: 'Batalkan pesanan atau tolak bukti bayar',
    },
];

export type OfficerAccount = {
    id: number;
    name: string;
    email: string;
    phone: string | null;
    class_id: number | null;
    class_name: string | null;
    identity_number: string | null;
    access: PicketFeature[];
};

const NO_CLASS = 'none';

/** SmeCart "Dept Picket Officer · Edit Account". */
export function EditAccountDrawer({
    officer,
    unitName,
    classes,
    children,
}: {
    officer: OfficerAccount;
    unitName: string;
    classes: { id: number; name: string }[];
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent variant="drawer">
                <EditAccountBody
                    officer={officer}
                    unitName={unitName}
                    classes={classes}
                    onDone={() => setOpen(false)}
                />
            </DialogContent>
        </Dialog>
    );
}

function EditAccountBody({
    officer,
    unitName,
    classes,
    onDone,
}: {
    officer: OfficerAccount;
    unitName: string;
    classes: { id: number; name: string }[];
    onDone: () => void;
}) {
    const [name, setName] = useState(officer.name);
    const [classId, setClassId] = useState(
        officer.class_id === null ? NO_CLASS : String(officer.class_id),
    );
    const [phone, setPhone] = useState(officer.phone ?? '');
    const [access, setAccess] = useState(officer.access);
    const [confirming, setConfirming] = useState(false);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const visit = {
        preserveScroll: true,
        onStart: () => setSaving(true),
        onFinish: () => setSaving(false),
        onSuccess: onDone,
        onError: setErrors,
    };

    if (confirming) {
        return (
            <>
                <ModalHead icon={UserX} tone="danger">
                    <DialogTitle>Nonaktifkan {officer.name}?</DialogTitle>
                    <DialogDescription>
                        Akun dilepas dari {unitName} dan tidak bisa masuk lagi
                    </DialogDescription>
                </ModalHead>
                <ModalNotice icon={OctagonAlert} tone="danger">
                    POS {unitName} berhenti sampai kamu menugaskan petugas lain.
                    Hanya super admin yang bisa mengaktifkan akun ini lagi.
                </ModalNotice>
                <InputError message={Object.values(errors)[0]} />
                <DialogFooter>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => setConfirming(false)}
                    >
                        Kembali
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={saving}
                        onClick={() =>
                            router.post(deactivate(officer.id).url, {}, visit)
                        }
                    >
                        {saving ? (
                            <Spinner className="size-4" />
                        ) : (
                            <UserX className="size-4" aria-hidden="true" />
                        )}
                        Nonaktifkan akun
                    </Button>
                </DialogFooter>
            </>
        );
    }

    return (
        <>
            <ModalHead icon={UserPen}>
                <DialogTitle>Ubah akun</DialogTitle>
                <DialogDescription>
                    {officer.name} · petugas piket
                </DialogDescription>
            </ModalHead>

            <ModalField label="Nama lengkap" htmlFor="officer-name">
                <input
                    id="officer-name"
                    value={name}
                    maxLength={255}
                    onChange={(event) => setName(event.target.value)}
                    className={modalInputClass}
                />
                <InputError message={errors.name} />
            </ModalField>

            <div className="grid gap-3 sm:grid-cols-2">
                <ModalField label="NIS / NIP" htmlFor="officer-nis">
                    <input
                        id="officer-nis"
                        value={officer.identity_number ?? '—'}
                        disabled
                        className={modalInputClass}
                    />
                </ModalField>
                <ModalField label="Kelas" htmlFor="officer-class">
                    <Select value={classId} onValueChange={setClassId}>
                        <SelectTrigger
                            id="officer-class"
                            className="h-11 w-full"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value={NO_CLASS}>
                                Tanpa kelas
                            </SelectItem>
                            {classes.map((item) => (
                                <SelectItem
                                    key={item.id}
                                    value={String(item.id)}
                                >
                                    {item.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={errors.class_id} />
                </ModalField>
            </div>

            <ModalField label="Ditugaskan di" htmlFor="officer-unit">
                <div className="relative">
                    <Store
                        className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle"
                        aria-hidden="true"
                    />
                    <input
                        id="officer-unit"
                        value={unitName}
                        disabled
                        className={cn(modalInputClass, 'pl-10')}
                    />
                </div>
            </ModalField>

            <ModalField label="WhatsApp" htmlFor="officer-phone">
                <div className="relative">
                    <Phone
                        className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle"
                        aria-hidden="true"
                    />
                    <input
                        id="officer-phone"
                        type="tel"
                        inputMode="tel"
                        value={phone}
                        maxLength={30}
                        onChange={(event) => setPhone(event.target.value)}
                        placeholder="0812-3456-7890"
                        className={cn(modalInputClass, 'pl-10')}
                    />
                </div>
                <InputError message={errors.phone} />
            </ModalField>

            <div className="rounded-[20px] bg-canvas px-4 py-3">
                <p className="pb-1 text-xs font-bold text-subtle">Hak akses</p>
                {PICKET_FEATURES.map((feature) => (
                    <ModalToggle
                        key={feature.key}
                        title={feature.title}
                        description={feature.description}
                        checked={access.includes(feature.key)}
                        onChange={(on) =>
                            setAccess((current) =>
                                on
                                    ? [...current, feature.key]
                                    : current.filter(
                                          (item) => item !== feature.key,
                                      ),
                            )
                        }
                    />
                ))}
            </div>

            <DialogFooter>
                <button
                    type="button"
                    onClick={() => {
                        setErrors({});
                        setConfirming(true);
                    }}
                    className="mr-auto inline-flex items-center gap-1.5 rounded-full !px-2 font-bold text-[#B91C1C] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35 max-sm:!flex-none"
                >
                    <UserX className="size-4" aria-hidden="true" />
                    Nonaktifkan
                </button>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button
                    type="button"
                    disabled={saving || name.trim() === ''}
                    onClick={() =>
                        router.put(
                            update(officer.id).url,
                            {
                                name,
                                class_id: classId === NO_CLASS ? null : classId,
                                phone: phone.trim() || null,
                                access,
                            },
                            visit,
                        )
                    }
                >
                    {saving ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Check className="size-4" aria-hidden="true" />
                    )}
                    Simpan
                </Button>
            </DialogFooter>
        </>
    );
}

/** SmeCart "Dept Picket Officer · Reset Password". */
export function ResetPasswordDialog({
    officer,
    unitName,
    temporaryPassword,
    children,
}: {
    officer: OfficerAccount;
    unitName: string;
    /** Only present right after a reset; shown once. */
    temporaryPassword: string | null;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [method, setMethod] = useState<'temporary' | 'link'>('temporary');
    const [done, setDone] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | undefined>();

    const submit = () =>
        router.post(
            password(officer.id).url,
            { method },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () =>
                    method === 'temporary' ? setDone(true) : setOpen(false),
                onError: (errors) => setError(Object.values(errors)[0]),
            },
        );

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(temporaryPassword ?? '');
            toast.success('Kata sandi disalin.');
        } catch {
            toast.error('Salin manual, browser menolak akses papan klip.');
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (next) {
                    setDone(false);
                    setError(undefined);
                }
            }}
        >
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent>
                {done && temporaryPassword ? (
                    <>
                        <ModalHead icon={KeyRound} tone="success">
                            <DialogTitle>Kata sandi sementara</DialogTitle>
                            <DialogDescription>
                                Berikan langsung ke {officer.name}
                            </DialogDescription>
                        </ModalHead>
                        <div className="flex items-center gap-3 rounded-[20px] bg-canvas px-4 py-3">
                            <code className="min-w-0 flex-1 font-mono text-lg font-bold break-all text-ink select-all">
                                {temporaryPassword}
                            </code>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={copy}
                            >
                                <Copy className="size-4" aria-hidden="true" />
                                Salin
                            </Button>
                        </div>
                        <ModalNotice icon={Info}>
                            Kata sandi ini hanya ditampilkan sekali. Saat masuk,{' '}
                            {officer.name} wajib menggantinya.
                        </ModalNotice>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button type="button">Selesai</Button>
                            </DialogClose>
                        </DialogFooter>
                    </>
                ) : (
                    <>
                        <ModalHead icon={KeyRound}>
                            <DialogTitle>
                                Atur ulang kata sandi {officer.name}?
                            </DialogTitle>
                            <DialogDescription>
                                {[officer.class_name, unitName]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </DialogDescription>
                        </ModalHead>
                        <ModalChoices label="Caranya">
                            <ModalChoice
                                name="reset-method"
                                value="temporary"
                                checked={method === 'temporary'}
                                onChange={() => setMethod('temporary')}
                                title="Buat kata sandi sementara"
                                description="Wajib diganti saat masuk berikutnya"
                            />
                            <ModalChoice
                                name="reset-method"
                                value="link"
                                checked={method === 'link'}
                                onChange={() => setMethod('link')}
                                title="Kirim link atur ulang"
                                description={`Ke ${officer.email}`}
                            />
                        </ModalChoices>
                        <InputError message={error} />
                        <ModalNotice icon={Info} tone="warning">
                            {officer.name} langsung dikeluarkan dari perangkat
                            POS.
                        </ModalNotice>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button type="button" variant="outline">
                                    Batal
                                </Button>
                            </DialogClose>
                            <Button
                                type="button"
                                onClick={submit}
                                disabled={saving}
                            >
                                {saving ? (
                                    <Spinner className="size-4" />
                                ) : (
                                    <KeyRound
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                )}
                                Atur ulang
                            </Button>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
    );
}

type Session = {
    id: string;
    device: string;
    last_active: string;
    active: boolean;
};

/** SmeCart "Dept Picket Officer · Sign Out Everywhere". */
export function SignOutEverywhereDialog({
    officer,
    children,
}: {
    officer: OfficerAccount;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [sessions, setSessions] = useState<Session[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [saving, setSaving] = useState(false);

    const load = async () => {
        setSessions(null);
        setFailed(false);

        try {
            const response = await fetch(listSessions(officer.id).url, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });

            if (!response.ok) {
                throw new Error();
            }

            setSessions(
                ((await response.json()) as { sessions: Session[] }).sessions,
            );
        } catch {
            setFailed(true);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (next) {
                    void load();
                }
            }}
        >
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent>
                <ModalHead icon={LogOut} tone="danger">
                    <DialogTitle>
                        Keluarkan {officer.name} dari semua perangkat?
                    </DialogTitle>
                    <DialogDescription>
                        Mengakhiri setiap sesi yang aktif
                    </DialogDescription>
                </ModalHead>

                {failed ? (
                    <ModalNotice icon={CircleAlert} tone="danger">
                        Daftar sesi gagal dimuat. Kamu tetap bisa mengeluarkan
                        akun ini.
                    </ModalNotice>
                ) : sessions === null ? (
                    <Skeleton className="h-16 rounded-[20px]" />
                ) : (
                    <ul className="divide-y divide-line rounded-[20px] bg-canvas px-4 py-1">
                        {sessions.length === 0 && (
                            <li className="py-3 text-xs font-medium text-subtle">
                                Tidak ada perangkat yang sedang masuk.
                            </li>
                        )}
                        {sessions.map((session) => {
                            const Icon = /Android|iPhone|iPad/.test(
                                session.device,
                            )
                                ? Smartphone
                                : Monitor;

                            return (
                                <li
                                    key={session.id}
                                    className="flex items-center gap-2.5 py-[11px]"
                                >
                                    <Icon
                                        className="size-4 shrink-0 text-ink"
                                        aria-hidden="true"
                                    />
                                    <span className="min-w-0 flex-1 truncate text-xs font-bold text-ink">
                                        {session.device}
                                    </span>
                                    <span
                                        className={cn(
                                            'text-xs font-semibold',
                                            session.active
                                                ? 'text-[#15803D]'
                                                : 'text-subtle',
                                        )}
                                    >
                                        {session.active
                                            ? 'Aktif sekarang'
                                            : new Date(
                                                  session.last_active,
                                              ).toLocaleString('id-ID', {
                                                  day: 'numeric',
                                                  month: 'short',
                                                  hour: '2-digit',
                                                  minute: '2-digit',
                                              })}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                )}

                <ModalNotice icon={OctagonAlert} tone="danger">
                    Kalau sedang bertugas, penjualan di POS berhenti sampai{' '}
                    {officer.name} masuk lagi.
                </ModalNotice>

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={saving}
                        onClick={() =>
                            router.delete(signOut(officer.id).url, {
                                preserveScroll: true,
                                onStart: () => setSaving(true),
                                onFinish: () => setSaving(false),
                                onSuccess: () => setOpen(false),
                            })
                        }
                    >
                        {saving ? (
                            <Spinner className="size-4" />
                        ) : (
                            <LogOut className="size-4" aria-hidden="true" />
                        )}
                        Keluarkan semua
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
