import { router } from '@inertiajs/react';
import { Info, PencilLine, Send } from 'lucide-react';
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
    modalTextareaClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { changes } from '@/routes/admin-jurusan/consignments';

const ITEMS = [
    'Jumlah (maksimal 20 pcs untuk awal)',
    'Harga jual',
    'Kemasan / label',
    'Informasi kedaluwarsa',
];

/** SmeCart "Dept Consignment · Ask Changes". */
export function AskChangesDialog({
    consignment,
    children,
}: {
    consignment: { id: number; product_name: string; quantity: number };
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState<string[]>([]);
    const [message, setMessage] = useState('');
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const submit = () =>
        router.post(
            changes(consignment.id).url,
            { items, message: message.trim() || null },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => {
                    setOpen(false);
                    setItems([]);
                    setMessage('');
                },
                onError: setErrors,
            },
        );

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-[560px]">
                <ModalHead icon={PencilLine}>
                    <DialogTitle>Minta perubahan</DialogTitle>
                    <DialogDescription>
                        {consignment.product_name} · {consignment.quantity} pcs
                    </DialogDescription>
                </ModalHead>

                <ModalGroup label="Yang perlu diubah">
                    <div className="flex flex-col gap-2.5">
                        {ITEMS.map((item) => (
                            <ModalCheck
                                key={item}
                                checked={items.includes(item)}
                                onChange={(on) =>
                                    setItems((current) =>
                                        on
                                            ? [...current, item]
                                            : current.filter(
                                                  (value) => value !== item,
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

                <ModalField label="Pesan untuk penjual" htmlFor="ask-message">
                    <textarea
                        id="ask-message"
                        rows={3}
                        value={message}
                        maxLength={500}
                        onChange={(event) => setMessage(event.target.value)}
                        placeholder="Mulai dari 20 pcs per hari dan tambahkan label tanggal produksi."
                        className={modalTextareaClass}
                    />
                    <InputError message={errors.message} />
                </ModalField>

                <ModalNotice icon={Info} tone="info">
                    Pengajuan kembali ke penjual dan tampil sebagai “Perubahan
                    diminta”.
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
