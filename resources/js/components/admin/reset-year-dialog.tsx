import { router } from '@inertiajs/react';
import {
    Archive,
    CircleAlert,
    Download,
    GraduationCap,
    History,
    OctagonAlert,
    RotateCcw,
    Store,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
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
    ModalField,
    ModalGroup,
    ModalHead,
    ModalNotice,
    modalInputClass,
} from '@/components/ui/modal-kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { backup, reset, show } from '@/routes/admin/academic-year';

type Plan = {
    from: string;
    to: string;
    promoted: number;
    graduates: number;
    stores: number;
    moves: {
        class_id: number;
        class: string;
        students: number;
        target: number | null;
        options: { id: number; name: string }[];
    }[];
    blocked: string | null;
};

const CONFIRM = 'RESET';
const STAY = 'stay';

/** SmeCart "SA Settings · Reset Academic Year". */
export function ResetYearDialog({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(false);
    const [plan, setPlan] = useState<Plan | null>(null);
    const [failed, setFailed] = useState(false);
    const [targets, setTargets] = useState<Record<number, string>>({});
    const [confirm, setConfirm] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | undefined>();

    const load = async () => {
        setPlan(null);
        setFailed(false);

        try {
            const response = await fetch(show().url, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });

            if (!response.ok) {
                throw new Error();
            }

            setPlan((await response.json()) as Plan);
        } catch {
            setFailed(true);
        }
    };

    // Grade X classes lead to more than one major, so those need an answer.
    const unclear =
        plan?.moves.filter(
            (move) => move.target === null && move.options.length > 0,
        ) ?? [];
    const answered = unclear.every((move) => targets[move.class_id]);
    const staying =
        plan?.moves
            .filter((move) =>
                move.target === null
                    ? move.options.length === 0 ||
                      targets[move.class_id] === STAY
                    : false,
            )
            .reduce((total, move) => total + move.students, 0) ?? 0;

    const submit = () =>
        router.post(
            reset().url,
            {
                confirm,
                targets: Object.fromEntries(
                    unclear.map((move) => [
                        move.class_id,
                        targets[move.class_id] === STAY
                            ? null
                            : Number(targets[move.class_id]),
                    ]),
                ),
            },
            {
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setOpen(false),
                onError: (errors) => setError(Object.values(errors)[0]),
            },
        );

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (next) {
                    setConfirm('');
                    setTargets({});
                    setError(undefined);
                    void load();
                }
            }}
        >
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-[520px]">
                <ModalHead icon={OctagonAlert} tone="danger">
                    <DialogTitle>Reset tahun ajaran?</DialogTitle>
                    <DialogDescription>
                        {plan
                            ? `${plan.from} → ${plan.to}`
                            : 'Memuat ringkasan…'}
                    </DialogDescription>
                </ModalHead>

                {failed ? (
                    <ModalNotice icon={CircleAlert} tone="danger">
                        Ringkasan gagal dimuat. Tutup lalu coba lagi.
                    </ModalNotice>
                ) : plan === null ? (
                    <Skeleton className="h-44 rounded-[20px]" />
                ) : (
                    <>
                        <ModalGroup label="Yang akan terjadi">
                            <ul className="flex flex-col gap-2.5">
                                {[
                                    {
                                        icon: GraduationCap,
                                        text: `Menaikkan ${plan.promoted - staying} siswa satu tingkat (X → XI, XI → XII)`,
                                    },
                                    {
                                        icon: Archive,
                                        text: `Mengarsipkan ${plan.graduates} siswa kelas XII yang lulus`,
                                    },
                                    {
                                        icon: Store,
                                        text: `Menutup ${plan.stores} toko milik siswa yang lulus`,
                                    },
                                    {
                                        icon: History,
                                        text: 'Semua riwayat pesanan dan sanksi tetap disimpan',
                                    },
                                ].map(({ icon: Icon, text }) => (
                                    <li
                                        key={text}
                                        className="flex items-center gap-2.5 text-[13px] leading-5 font-semibold text-ink"
                                    >
                                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-canvas">
                                            <Icon
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        </span>
                                        {text}
                                    </li>
                                ))}
                            </ul>
                        </ModalGroup>

                        {unclear.length > 0 && (
                            <ModalGroup label="Pilih kelas tujuan">
                                <div className="flex flex-col gap-2.5">
                                    {unclear.map((move) => (
                                        <label
                                            key={move.class_id}
                                            className="grid items-center gap-2 sm:grid-cols-2"
                                        >
                                            <span className="text-[13px] font-semibold text-ink">
                                                {move.class} · {move.students}{' '}
                                                siswa
                                            </span>
                                            <select
                                                value={
                                                    targets[move.class_id] ?? ''
                                                }
                                                onChange={(event) =>
                                                    setTargets((current) => ({
                                                        ...current,
                                                        [move.class_id]:
                                                            event.target.value,
                                                    }))
                                                }
                                                className={modalInputClass}
                                            >
                                                <option value="" disabled>
                                                    Pilih kelas
                                                </option>
                                                {move.options.map((option) => (
                                                    <option
                                                        key={option.id}
                                                        value={option.id}
                                                    >
                                                        {option.name}
                                                    </option>
                                                ))}
                                                <option value={STAY}>
                                                    Tetap di {move.class}
                                                </option>
                                            </select>
                                        </label>
                                    ))}
                                </div>
                            </ModalGroup>
                        )}
                    </>
                )}

                <ModalField
                    label={`Ketik ${CONFIRM} untuk melanjutkan`}
                    htmlFor="year-confirm"
                >
                    <input
                        id="year-confirm"
                        value={confirm}
                        autoComplete="off"
                        onChange={(event) =>
                            setConfirm(event.target.value.toUpperCase())
                        }
                        placeholder={CONFIRM}
                        className={modalInputClass}
                    />
                    <InputError message={error} />
                </ModalField>

                <ModalNotice icon={OctagonAlert} tone="danger">
                    {plan?.blocked ??
                        'Tidak bisa dibatalkan. Unduh backup dulu.'}
                </ModalNotice>

                <DialogFooter>
                    <a
                        href={backup().url}
                        className="mr-auto inline-flex items-center gap-1.5 rounded-full !px-2 font-bold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35 max-sm:basis-full max-sm:justify-center"
                    >
                        <Download className="size-4" aria-hidden="true" />
                        Unduh backup
                    </a>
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
                            saving ||
                            plan === null ||
                            plan.blocked !== null ||
                            !answered ||
                            confirm !== CONFIRM
                        }
                    >
                        {saving ? (
                            <Spinner className="size-4" />
                        ) : (
                            <RotateCcw className="size-4" aria-hidden="true" />
                        )}
                        Reset tahun ajaran
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
