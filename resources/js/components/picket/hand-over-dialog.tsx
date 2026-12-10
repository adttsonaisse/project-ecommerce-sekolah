import { Banknote, Check, HandHelping, TriangleAlert } from 'lucide-react';
import { useRef, useState } from 'react';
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
    ModalGroup,
    ModalHead,
    ModalNotice,
} from '@/components/ui/modal-kit';
import { formatRupiah } from '@/lib/format';
import { shortOrderCode } from '@/lib/order-code';

type HandOverOrder = {
    code: string;
    buyer_name: string;
    buyer_meta?: string | null;
    product_name: string;
    quantity: number;
    subtotal: number;
};

const CODE_LENGTH = 4;

/** SmeCart "Picket Orders · Hand Over": check the buyer's code, then take the money. */
export function HandOverDialog({
    order,
    open,
    onOpenChange,
    onConfirm,
}: {
    order: HandOverOrder;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <HandOverBody order={order} onConfirm={onConfirm} />
            </DialogContent>
        </Dialog>
    );
}

function HandOverBody({
    order,
    onConfirm,
}: {
    order: HandOverOrder;
    onConfirm: () => void;
}) {
    const [typed, setTyped] = useState('');
    const input = useRef<HTMLInputElement>(null);
    const label = shortOrderCode(order.code);
    const expected = label.replace(/^#/, '');
    // Demo and POS codes are longer than four characters; nothing to check then.
    const checkable = expected.length === CODE_LENGTH;
    const complete = typed.length === CODE_LENGTH;
    const matches = typed === expected;

    return (
        <>
            <ModalHead icon={HandHelping}>
                <DialogTitle>Terima pembayaran {label}</DialogTitle>
                <DialogDescription>
                    {[
                        order.buyer_name,
                        order.buyer_meta,
                        formatRupiah(order.subtotal),
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </DialogDescription>
            </ModalHead>

            {checkable && (
                <ModalGroup label="Kode pengambilan pembeli">
                    <div
                        className="relative flex gap-2.5"
                        onClick={() => input.current?.focus()}
                    >
                        {Array.from({ length: CODE_LENGTH }, (_, index) => (
                            <span
                                key={index}
                                aria-hidden="true"
                                className="flex h-16 flex-1 items-center justify-center rounded-[20px] bg-brand-soft text-[28px] font-extrabold text-brand"
                            >
                                {typed[index] ?? ''}
                            </span>
                        ))}
                        <input
                            ref={input}
                            value={typed}
                            onChange={(event) =>
                                setTyped(
                                    event.target.value
                                        .toUpperCase()
                                        .replace(/[^A-Z0-9]/g, '')
                                        .slice(0, CODE_LENGTH),
                                )
                            }
                            aria-label="Kode pengambilan pembeli"
                            autoComplete="off"
                            autoCapitalize="characters"
                            className="absolute inset-0 cursor-text rounded-[20px] bg-transparent text-transparent caret-transparent outline-none focus-visible:ring-2 focus-visible:ring-brand/35"
                        />
                    </div>
                    <div aria-live="polite">
                        {complete && matches && (
                            <p className="flex items-center gap-2 rounded-[16px] bg-[#DCFCE7] px-4 py-3 text-xs font-semibold text-[#166534]">
                                <Check className="size-4" aria-hidden="true" />
                                Kode cocok · {order.quantity} ×{' '}
                                {order.product_name}
                            </p>
                        )}
                        {complete && !matches && (
                            <ModalNotice icon={TriangleAlert} tone="danger">
                                Kode tidak cocok dengan pesanan ini. Cek lagi
                                kode di HP pembeli.
                            </ModalNotice>
                        )}
                        {!complete && (
                            <p className="text-xs font-medium text-subtle">
                                Opsional. Cocokkan dengan kode di halaman
                                pesanan pembeli.
                            </p>
                        )}
                    </div>
                </ModalGroup>
            )}

            <ModalChoices label="Pembayaran">
                <ModalChoice
                    name="hand-over-payment"
                    value="cash"
                    checked
                    onChange={() => undefined}
                    title="Tunai diterima"
                    description={formatRupiah(order.subtotal)}
                    icon={Banknote}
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
                    disabled={typed !== '' && !matches}
                    onClick={onConfirm}
                >
                    <Check className="size-4" aria-hidden="true" />
                    Tandai lunas
                </Button>
            </DialogFooter>
        </>
    );
}
