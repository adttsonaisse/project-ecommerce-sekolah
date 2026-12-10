import { router } from '@inertiajs/react';
import { FileUp, Info, Send } from 'lucide-react';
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
    ModalCheck,
    ModalField,
    ModalGroup,
    ModalHead,
    ModalNotice,
    modalInputClass,
    modalTextareaClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { request } from '@/routes/admin/seller-applications/documents';

const DOCUMENTS = [
    'Surat dari guru pembimbing',
    'Surat izin orang tua',
    'Kartu pelajar',
    'Foto produk atau lapak',
];

const today = () =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format();

/** SmeCart "SA Applications · Request Documents". */
export function RequestDocumentsDialog({
    application,
    children,
}: {
    application: { id: number; store_name: string; user: { name: string } };
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState<string[]>([]);
    const [message, setMessage] = useState('');
    const [deadline, setDeadline] = useState('');
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const submit = () =>
        router.post(
            request(application.id).url,
            {
                items: DOCUMENTS.filter((item) => items.includes(item)),
                message: message.trim() || null,
                deadline: deadline || null,
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setOpen(false),
                onError: setErrors,
            },
        );

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (next) {
                    setItems([]);
                    setMessage('');
                    setDeadline('');
                    setErrors({});
                }
            }}
        >
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-[560px]">
                <ModalHead icon={FileUp}>
                    <DialogTitle>Minta dokumen</DialogTitle>
                    <DialogDescription>
                        {application.store_name} · {application.user.name}
                    </DialogDescription>
                </ModalHead>

                <ModalGroup label="Yang kurang">
                    <div className="flex flex-col gap-3">
                        {DOCUMENTS.map((item) => (
                            <ModalCheck
                                key={item}
                                checked={items.includes(item)}
                                onChange={(checked) =>
                                    setItems((current) =>
                                        checked
                                            ? [...current, item]
                                            : current.filter(
                                                  (other) => other !== item,
                                              ),
                                    )
                                }
                            >
                                {item}
                            </ModalCheck>
                        ))}
                    </div>
                    <InputError message={errors.items} />
                </ModalGroup>

                <ModalField
                    label="Pesan untuk pemohon"
                    htmlFor="documents-message"
                >
                    <textarea
                        id="documents-message"
                        rows={3}
                        maxLength={500}
                        value={message}
                        onChange={(event) => setMessage(event.target.value)}
                        placeholder="Foto yang jelas ya, semua tulisan harus terbaca."
                        className={modalTextareaClass}
                    />
                    <InputError message={errors.message} />
                </ModalField>

                <ModalField label="Tenggat" htmlFor="documents-deadline">
                    <input
                        id="documents-deadline"
                        type="date"
                        min={today()}
                        value={deadline}
                        onChange={(event) => setDeadline(event.target.value)}
                        className={modalInputClass}
                    />
                    <InputError message={errors.deadline} />
                </ModalField>

                <InputError message={errors.application} />

                <ModalNotice icon={Info} tone="info">
                    Pengajuan pindah ke “Perlu dokumen” sampai semua file
                    diunggah.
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
                        disabled={saving || items.length === 0}
                    >
                        {saving ? (
                            <Spinner className="size-4" />
                        ) : (
                            <Send className="size-4" aria-hidden="true" />
                        )}
                        Kirim permintaan
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
