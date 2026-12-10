import { router } from '@inertiajs/react';
import { Copy, Info, KeyRound } from 'lucide-react';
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
    ModalHead,
    ModalNotice,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';

/** SmeCart "Dept Picket Officer · Reset Password". */
export function ResetPasswordDialog({
    name,
    email,
    meta,
    url,
    notice,
    temporaryPassword,
    children,
}: {
    name: string;
    email: string;
    meta: string;
    url: string;
    notice: string;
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
            url,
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
                                Berikan langsung ke {name}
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
                            {name} wajib menggantinya.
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
                                Atur ulang kata sandi {name}?
                            </DialogTitle>
                            <DialogDescription>{meta}</DialogDescription>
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
                                description={`Ke ${email}`}
                            />
                        </ModalChoices>
                        <InputError message={error} />
                        <ModalNotice icon={Info} tone="warning">
                            {notice}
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
