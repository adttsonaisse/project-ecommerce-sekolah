import { Banknote, Wallet } from 'lucide-react';
import { useState } from 'react';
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
    ModalHead,
    ModalSummary,
} from '@/components/ui/modal-kit';
import { formatRupiah } from '@/lib/format';

/** SmeCart "Consignment · Approve Payout". */
export function ApprovePayoutDialog({
    open,
    onOpenChange,
    seller,
    product,
    sold,
    earnings,
    paid,
    amount,
    onConfirm,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    seller: string;
    product: string;
    sold: number;
    earnings: number;
    paid: number;
    amount: number;
    onConfirm: (method: 'Transfer' | 'Tunai') => void;
}) {
    const [method, setMethod] = useState<'Transfer' | 'Tunai'>('Tunai');

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <ModalHead icon={Wallet}>
                    <DialogTitle>
                        Cairkan {formatRupiah(amount)} ke {seller}?
                    </DialogTitle>
                    <DialogDescription>{product}</DialogDescription>
                </ModalHead>

                <ModalSummary
                    rows={[
                        {
                            label: `Hak seller (${sold} terjual)`,
                            value: formatRupiah(earnings),
                        },
                        {
                            label: 'Sudah dicairkan',
                            value: `− ${formatRupiah(paid)}`,
                        },
                        {
                            label: 'Dicairkan sekarang',
                            value: formatRupiah(amount),
                            strong: true,
                            valueClassName: 'text-base',
                        },
                    ]}
                />

                <ModalChoices label="Dibayar lewat" columns={2}>
                    <ModalChoice
                        name="payout-method"
                        value="Tunai"
                        checked={method === 'Tunai'}
                        onChange={() => setMethod('Tunai')}
                        title="Tunai"
                        description="Diserahkan langsung"
                        icon={Banknote}
                    />
                    <ModalChoice
                        name="payout-method"
                        value="Transfer"
                        checked={method === 'Transfer'}
                        onChange={() => setMethod('Transfer')}
                        title="Transfer"
                        description="Rekening / e-wallet"
                        icon={Wallet}
                    />
                </ModalChoices>
                <p className="text-xs font-medium text-subtle">
                    SmeCart hanya mencatat pencairan ini. Uangnya tetap kamu
                    serahkan sendiri.
                </p>

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                    <Button type="button" onClick={() => onConfirm(method)}>
                        <Wallet className="size-4" aria-hidden="true" />
                        Catat {formatRupiah(amount)}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
