import { router } from '@inertiajs/react';
import {
    Archive,
    CircleAlert,
    Download,
    FileText,
    Handshake,
    Lock,
    OctagonAlert,
    UserRoundX,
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
import { formatRupiah } from '@/lib/format';
import { close, download, show } from '@/routes/admin-jurusan/semester';

type Semester = {
    name: string;
    unit: string;
    agreements: number;
    unpaid: number;
    pending_reports: number;
};

const CONFIRM = 'TUTUP';

/** SmeCart "Dept Settings · Close Semester". */
export function CloseSemesterDialog({ children }: { children: ReactNode }) {
    const [open, setOpen] = useState(false);
    const [semester, setSemester] = useState<Semester | null>(null);
    const [failed, setFailed] = useState(false);
    const [confirm, setConfirm] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | undefined>();

    const load = async () => {
        setSemester(null);
        setFailed(false);

        try {
            const response = await fetch(show().url, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });

            if (!response.ok) {
                throw new Error();
            }

            setSemester((await response.json()) as Semester);
        } catch {
            setFailed(true);
        }
    };

    const submit = () =>
        router.post(
            close().url,
            { confirm },
            {
                preserveScroll: true,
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
                    setError(undefined);
                    void load();
                }
            }}
        >
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-[520px]">
                <ModalHead icon={OctagonAlert} tone="danger">
                    <DialogTitle>Tutup semester?</DialogTitle>
                    <DialogDescription>
                        {semester
                            ? `${semester.name} · ${semester.unit}`
                            : 'Memuat ringkasan…'}
                    </DialogDescription>
                </ModalHead>

                {failed ? (
                    <ModalNotice icon={CircleAlert} tone="danger">
                        Ringkasan semester gagal dimuat. Tutup lalu coba lagi.
                    </ModalNotice>
                ) : semester === null ? (
                    <Skeleton className="h-44 rounded-[20px]" />
                ) : (
                    <ModalGroup label="Yang akan terjadi">
                        <ul className="flex flex-col gap-2.5">
                            {[
                                {
                                    icon: Archive,
                                    text: 'Mengarsipkan semua laporan harian dan log aktivitas',
                                },
                                {
                                    icon: Handshake,
                                    text: `Mengakhiri ${semester.agreements} titipan dan mencairkan ${formatRupiah(semester.unpaid)} ke penjual`,
                                },
                                {
                                    icon: UserRoundX,
                                    text: 'Mencabut akses petugas piket sampai ada penugasan baru',
                                },
                                {
                                    icon: FileText,
                                    text: 'Mengirim ringkasan semester ke super admin',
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
                )}

                <ModalField
                    label={`Ketik ${CONFIRM} untuk melanjutkan`}
                    htmlFor="semester-confirm"
                >
                    <input
                        id="semester-confirm"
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

                {semester !== null && semester.pending_reports > 0 && (
                    <ModalNotice icon={OctagonAlert} tone="danger">
                        {semester.pending_reports} laporan hari ini belum
                        dikirim. Minta petugas mengirimnya dulu.
                    </ModalNotice>
                )}

                <DialogFooter>
                    <a
                        href={download().url}
                        className="mr-auto inline-flex items-center gap-1.5 rounded-full !px-2 font-bold text-brand outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand/35 max-sm:basis-full max-sm:justify-center"
                    >
                        <Download className="size-4" aria-hidden="true" />
                        Unduh ringkasan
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
                            semester === null ||
                            semester.pending_reports > 0 ||
                            confirm !== CONFIRM
                        }
                    >
                        {saving ? (
                            <Spinner className="size-4" />
                        ) : (
                            <Lock className="size-4" aria-hidden="true" />
                        )}
                        Tutup semester
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
