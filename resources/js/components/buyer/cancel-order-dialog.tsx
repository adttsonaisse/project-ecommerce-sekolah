import { Form } from '@inertiajs/react';
import { CircleX, Info, X } from 'lucide-react';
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
import {
    ModalHead,
    ModalNotice,
    ModalReason,
    OTHER_REASON,
    joinReason,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { shortOrderCode } from '@/lib/order-code';
import { cancel as cancelOrder } from '@/routes/orders';

const BUYER_CANCEL_REASONS = [
    'Salah pilih barang',
    'Pesanannya terlalu lama',
    'Tidak bisa ambil hari ini',
    OTHER_REASON,
];

export type CancellableOrder = {
    id: number;
    code: string;
    total_price: number;
    cancellable_items: { id: number; name: string; quantity: number }[];
};

/** SmeCart "Buyer Orders · Cancel Order" (bottom sheet on phones). */
export function BuyerCancelOrderDialog({
    order,
    open,
    onOpenChange,
    storeLabel,
    preparing = false,
}: {
    order: CancellableOrder | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    storeLabel?: string | null;
    preparing?: boolean;
}) {
    const [reason, setReason] = useState(BUYER_CANCEL_REASONS[0]);
    const [message, setMessage] = useState('');
    const cancelReason = joinReason(reason, message);
    const itemCount = order?.cancellable_items.reduce(
        (sum, item) => sum + item.quantity,
        0,
    );

    return (
        <Dialog open={open && order !== null} onOpenChange={onOpenChange}>
            <DialogContent>
                {order && (
                    <Form
                        {...cancelOrder.form(order.id)}
                        onSuccess={() => onOpenChange(false)}
                        className="contents"
                    >
                        {({ processing, errors }) => (
                            <>
                                <ModalHead icon={CircleX} tone="danger">
                                    <DialogTitle>
                                        Batalkan pesanan{' '}
                                        {shortOrderCode(order.code)}?
                                    </DialogTitle>
                                    <DialogDescription>
                                        {[
                                            storeLabel,
                                            `${itemCount} item`,
                                            `Rp ${order.total_price.toLocaleString('id-ID')}`,
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </DialogDescription>
                                </ModalHead>

                                <ModalReason
                                    name="buyer-cancel-reason"
                                    label="Kenapa dibatalkan?"
                                    reasons={BUYER_CANCEL_REASONS}
                                    reason={reason}
                                    onReason={setReason}
                                    message={message}
                                    onMessage={
                                        reason === OTHER_REASON
                                            ? setMessage
                                            : undefined
                                    }
                                    messageLabel="Ceritakan alasannya"
                                    messagePlaceholder="Contoh: jadwal ambil berubah"
                                />
                                <input
                                    type="hidden"
                                    name="cancel_reason"
                                    value={cancelReason}
                                />
                                <InputError message={errors.cancel_reason} />

                                <ModalNotice icon={Info}>
                                    {preparing
                                        ? 'Penjual sudah mulai menyiapkan pesananmu. '
                                        : ''}
                                    Hanya item yang belum dibayar dan belum
                                    selesai yang dibatalkan
                                    {order.cancellable_items.length > 0
                                        ? `: ${order.cancellable_items
                                              .map(
                                                  (item) =>
                                                      `${item.name} ×${item.quantity}`,
                                              )
                                              .join(', ')}.`
                                        : '.'}
                                </ModalNotice>

                                <DialogFooter>
                                    <DialogClose asChild>
                                        <Button type="button" variant="outline">
                                            Tetap pesan
                                        </Button>
                                    </DialogClose>
                                    <Button
                                        type="submit"
                                        variant="destructive"
                                        disabled={
                                            processing || cancelReason === ''
                                        }
                                    >
                                        {processing ? (
                                            <Spinner className="size-4" />
                                        ) : (
                                            <X
                                                className="size-4"
                                                aria-hidden="true"
                                            />
                                        )}
                                        Batalkan pesanan
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                )}
            </DialogContent>
        </Dialog>
    );
}
