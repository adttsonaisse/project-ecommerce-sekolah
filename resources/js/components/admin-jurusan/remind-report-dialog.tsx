import { router } from '@inertiajs/react';
import { Bell, BellRing, MessageCircle, Send } from 'lucide-react';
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
    ModalChoice,
    ModalChoices,
    ModalField,
    ModalHead,
    modalTextareaClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { remind } from '@/routes/admin-jurusan/reports';

/** "0812-…" to the international form WhatsApp links need. */
function whatsappNumber(phone: string | null): string | null {
    const digits = (phone ?? '').replace(/\D/g, '');

    if (digits.length < 9) {
        return null;
    }

    return digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
}

/** SmeCart "Dept Dashboard · Remind Report". */
export function RemindReportDialog({
    officer,
    unitName,
    children,
}: {
    officer: { name: string; phone: string | null };
    unitName: string;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [channel, setChannel] = useState<'app' | 'whatsapp'>('app');
    const [message, setMessage] = useState(
        `Hai ${officer.name}, tolong kirim laporan penjualan dan hitungan kas hari ini ya. Terima kasih!`,
    );
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | undefined>();
    const number = whatsappNumber(officer.phone);

    const submit = () => {
        if (channel === 'whatsapp') {
            window.open(
                `https://wa.me/${number}?text=${encodeURIComponent(message)}`,
                '_blank',
                'noopener',
            );
            setOpen(false);

            return;
        }

        router.post(
            remind().url,
            { message },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setOpen(false),
                onError: (errors) => setError(Object.values(errors)[0]),
            },
        );
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent>
                <ModalHead icon={BellRing}>
                    <DialogTitle>
                        Ingatkan {officer.name} soal laporan hari ini?
                    </DialogTitle>
                    <DialogDescription>
                        Petugas piket · {unitName}
                    </DialogDescription>
                </ModalHead>

                <ModalField label="Pesan" htmlFor="remind-message">
                    <textarea
                        id="remind-message"
                        rows={3}
                        value={message}
                        maxLength={300}
                        onChange={(event) => setMessage(event.target.value)}
                        className={modalTextareaClass}
                    />
                    <InputError message={error} />
                </ModalField>

                <ModalChoices label="Kirim lewat" columns={2}>
                    <ModalChoice
                        name="remind-channel"
                        value="app"
                        icon={Bell}
                        checked={channel === 'app'}
                        onChange={() => setChannel('app')}
                        title="Notifikasi aplikasi"
                    />
                    <ModalChoice
                        name="remind-channel"
                        value="whatsapp"
                        icon={MessageCircle}
                        checked={channel === 'whatsapp'}
                        onChange={() => setChannel('whatsapp')}
                        title="WhatsApp"
                        description={
                            number === null ? 'Nomor belum diisi' : undefined
                        }
                        disabled={number === null}
                    />
                </ModalChoices>

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        onClick={submit}
                        disabled={saving || message.trim() === ''}
                    >
                        {saving ? (
                            <Spinner className="size-4" />
                        ) : (
                            <Send className="size-4" aria-hidden="true" />
                        )}
                        Kirim pengingat
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
