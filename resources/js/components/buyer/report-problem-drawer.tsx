import { Link } from '@inertiajs/react';
import {
    Banknote,
    Clock4,
    Flag,
    Info,
    PackageX,
    Send,
    TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { PhotoPicker } from '@/components/photo-picker';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    ModalChoice,
    ModalChoices,
    ModalField,
    ModalGroup,
    ModalHead,
    ModalNotice,
} from '@/components/ui/modal-kit';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { shortOrderCode } from '@/lib/order-code';
import { show as showOrder } from '@/routes/orders';
import type { ChatConversation } from '@/types/chat';

const TYPES = [
    { value: 'Barang kurang', icon: PackageX },
    { value: 'Barang salah atau rusak', icon: TriangleAlert },
    { value: 'Belum siap saat diambil', icon: Clock4 },
    { value: 'Harga tidak sesuai', icon: Banknote },
];

const WANTED = ['Barangnya dilengkapi', 'Uang kembali'];

const WHOLE_ORDER = 'Seluruh pesanan';

/** SmeCart "Buyer Chat · Report a Problem". The report is sent as a chat message to the seller. */
export function ReportProblemDrawer({
    conversation,
    open,
    onOpenChange,
    onSend,
}: {
    conversation: ChatConversation;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSend: (body: string, photo?: File) => Promise<boolean>;
}) {
    const items = (conversation.items ?? []).map(
        (item) => `${item.name} · ${item.quantity}×`,
    );
    const [type, setType] = useState(TYPES[0].value);
    const [item, setItem] = useState(items[0] ?? WHOLE_ORDER);
    const [details, setDetails] = useState('');
    const [wanted, setWanted] = useState(WANTED[0]);
    const [photos, setPhotos] = useState<File[]>([]);
    const [sending, setSending] = useState(false);
    const [failed, setFailed] = useState(false);

    const send = async () => {
        setSending(true);
        setFailed(false);

        const sent = await onSend(
            [
                `Laporan masalah: ${type}`,
                `Barang: ${item}`,
                details.trim() && `Keterangan: ${details.trim()}`,
                `Yang saya harapkan: ${wanted}`,
            ]
                .filter(Boolean)
                .join('\n'),
            photos[0],
        );

        setSending(false);

        if (sent) {
            setDetails('');
            setPhotos([]);
            onOpenChange(false);
        } else {
            setFailed(true);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent variant="drawer">
                <ModalHead icon={Flag} tone="danger">
                    <DialogTitle>Laporkan masalah</DialogTitle>
                    <DialogDescription>
                        Pesanan {shortOrderCode(conversation.order_code)} ·{' '}
                        {conversation.counterpart.name}
                    </DialogDescription>
                </ModalHead>

                <ModalChoices label="Apa yang salah?" columns={2}>
                    {TYPES.map((option) => (
                        <ModalChoice
                            key={option.value}
                            name="report-type"
                            value={option.value}
                            checked={type === option.value}
                            onChange={setType}
                            title={option.value}
                            icon={option.icon}
                        />
                    ))}
                </ModalChoices>

                {items.length > 0 && (
                    <ModalField label="Barang yang mana?" htmlFor="report-item">
                        <Select value={item} onValueChange={setItem}>
                            <SelectTrigger id="report-item" className="w-full">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[...new Set(items), WHOLE_ORDER].map(
                                    (option) => (
                                        <SelectItem key={option} value={option}>
                                            {option}
                                        </SelectItem>
                                    ),
                                )}
                            </SelectContent>
                        </Select>
                    </ModalField>
                )}

                <ModalField
                    label="Ceritakan lebih lanjut"
                    htmlFor="report-text"
                >
                    <textarea
                        id="report-text"
                        data-slot="textarea"
                        rows={3}
                        maxLength={1500}
                        value={details}
                        onChange={(event) => setDetails(event.target.value)}
                        placeholder="Contoh: roti bakarnya tidak ada di kantong."
                        className="min-h-[88px] w-full resize-none rounded-[20px] border border-line bg-white px-4 py-3 text-[13px] leading-5 font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20"
                    />
                </ModalField>

                <ModalGroup label="Foto (opsional)">
                    <PhotoPicker files={photos} onFiles={setPhotos} />
                </ModalGroup>

                <ModalChoices label="Kamu ingin apa?" columns={2}>
                    {WANTED.map((option) => (
                        <ModalChoice
                            key={option}
                            name="report-wanted"
                            value={option}
                            checked={wanted === option}
                            onChange={setWanted}
                            title={option}
                        />
                    ))}
                </ModalChoices>

                <ModalNotice icon={Info} tone="info">
                    Laporan dikirim sebagai pesan ke{' '}
                    {conversation.counterpart.name} di chat ini.
                    {wanted === 'Uang kembali' && (
                        <>
                            {' '}
                            Supaya tercatat, ajukan juga lewat{' '}
                            <Link
                                href={showOrder(conversation.order_id)}
                                className="underline"
                            >
                                halaman pesanan
                            </Link>
                            .
                        </>
                    )}
                </ModalNotice>
                {failed && (
                    <p
                        role="alert"
                        className="text-xs font-semibold text-danger"
                    >
                        Laporan gagal dikirim. Coba lagi.
                    </p>
                )}

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                    <Button type="button" onClick={send} disabled={sending}>
                        {sending ? (
                            <Spinner className="size-4" />
                        ) : (
                            <Send className="size-4" aria-hidden="true" />
                        )}
                        Kirim laporan
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
