import { router } from '@inertiajs/react';
import { PencilLine, Send } from 'lucide-react';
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
    ModalStepper,
    modalTextareaClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { resubmit } from '@/routes/seller/consignments';

/** The seller's answer to "Ask Changes". */
export function ResubmitConsignmentDialog({
    consignment,
    request,
    children,
}: {
    consignment: {
        id: number;
        product_name: string;
        up_jurusan_name: string;
        requested_quantity: number;
        note: string | null;
    };
    request: { items: string[]; message: string | null };
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [quantity, setQuantity] = useState(consignment.requested_quantity);
    const [note, setNote] = useState(consignment.note ?? '');
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const submit = () =>
        router.post(
            resubmit(consignment.id).url,
            { requested_quantity: quantity, note: note.trim() || null },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setOpen(false),
                onError: setErrors,
            },
        );

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent>
                <ModalHead icon={PencilLine}>
                    <DialogTitle>Perbarui pengajuan</DialogTitle>
                    <DialogDescription>
                        {consignment.product_name} ·{' '}
                        {consignment.up_jurusan_name}
                    </DialogDescription>
                </ModalHead>

                <ModalNotice icon={PencilLine} tone="warning">
                    <p>{request.items.join(', ')}</p>
                    {request.message && (
                        <p className="font-medium">“{request.message}”</p>
                    )}
                </ModalNotice>

                <ModalGroup label="Jumlah yang dititipkan">
                    <ModalStepper
                        value={quantity}
                        onChange={setQuantity}
                        max={100000}
                        editable
                        className="self-start"
                    />
                    <InputError message={errors.requested_quantity} />
                </ModalGroup>

                <ModalField
                    label="Catatan untuk admin jurusan"
                    htmlFor="resubmit-note"
                >
                    <textarea
                        id="resubmit-note"
                        rows={3}
                        value={note}
                        maxLength={500}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Label tanggal produksi sudah ditambahkan."
                        className={modalTextareaClass}
                    />
                    <InputError message={errors.note} />
                </ModalField>

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                    <Button type="button" onClick={submit} disabled={saving}>
                        {saving ? (
                            <Spinner className="size-4" />
                        ) : (
                            <Send className="size-4" aria-hidden="true" />
                        )}
                        Kirim ulang
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
