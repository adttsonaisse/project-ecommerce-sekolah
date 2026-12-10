import { ArrowRight, Check, Info, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalHead, ModalNotice } from '@/components/ui/modal-kit';
import { formatRupiah } from '@/lib/format';

type Tier = { min_spend: number; fee: number };

const feeLabel = (tier: Tier | undefined) =>
    tier ? (tier.fee === 0 ? 'Gratis' : formatRupiah(tier.fee)) : '–';

function feeChanges(saved: Tier[], next: Tier[]) {
    const spends = [
        ...new Set([...saved, ...next].map((tier) => tier.min_spend)),
    ].sort((a, b) => a - b);

    return spends.flatMap((spend) => {
        const before = saved.find((tier) => tier.min_spend === spend);
        const after = next.find((tier) => tier.min_spend === spend);

        return before?.fee === after?.fee
            ? []
            : [
                  {
                      label:
                          spend === 0
                              ? 'Tarif dasar'
                              : `Belanja mulai ${formatRupiah(spend)}`,
                      before: feeLabel(before),
                      after: after ? feeLabel(after) : 'Dihapus',
                  },
              ];
    });
}

/** SmeCart "SA Delivery Fees · Publish". */
export function PublishFeesDialog({
    open,
    onOpenChange,
    saved,
    next,
    onConfirm,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    saved: Tier[];
    next: Tier[];
    onConfirm: () => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <ModalHead icon={Send}>
                    <DialogTitle>Terapkan biaya antar baru?</DialogTitle>
                    <DialogDescription>
                        Pembeli langsung melihat tarif baru saat checkout
                    </DialogDescription>
                </ModalHead>

                <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-[20px] bg-canvas px-4 py-1">
                    {feeChanges(saved, next).map((change) => (
                        <li
                            key={change.label}
                            className="flex items-center gap-2 py-3 text-xs"
                        >
                            <span className="min-w-0 flex-1 font-semibold text-ink">
                                {change.label}
                            </span>
                            <span className="font-medium text-subtle tabular-nums">
                                {change.before}
                            </span>
                            <ArrowRight
                                className="size-3.5 shrink-0 text-subtle"
                                aria-label="menjadi"
                            />
                            <span className="font-extrabold text-brand tabular-nums">
                                {change.after}
                            </span>
                        </li>
                    ))}
                </ul>

                <ModalNotice icon={Info} tone="info">
                    Pesanan yang sudah dibuat tetap memakai biaya antar lama.
                </ModalNotice>

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                    <Button type="button" onClick={onConfirm}>
                        <Check className="size-4" aria-hidden="true" />
                        Terapkan
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
