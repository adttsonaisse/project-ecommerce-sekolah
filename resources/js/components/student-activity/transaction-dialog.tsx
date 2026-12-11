import { Link } from '@inertiajs/react';
import { ArrowRight, Receipt } from 'lucide-react';
import { rupiah } from '@/components/seller/consignment-parts';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalHead, ModalSummary } from '@/components/ui/modal-kit';
import { CHANNEL_LABELS, formatActivityDate } from '@/lib/student-activity';
import type { Transaction } from '@/lib/student-activity';

export function TransactionDialog({
    transaction,
    canOpenOrder,
    open,
    onOpenChange,
}: {
    /** Stays set while the popup closes, so it does not go blank. */
    transaction: Transaction | undefined;
    /** Only the general admin has a page for every order. */
    canOpenOrder: boolean;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            {transaction && (
                <DialogContent>
                    <ModalHead icon={Receipt}>
                        <DialogTitle className="break-all">
                            {transaction.code}
                        </DialogTitle>
                        <DialogDescription>
                            {[
                                transaction.kind === 'buy' ? 'Beli' : 'Jual',
                                CHANNEL_LABELS[transaction.channel],
                                formatActivityDate(transaction.at),
                            ].join(' · ')}
                        </DialogDescription>
                    </ModalHead>
                    <ModalSummary
                        rows={[
                            ...transaction.items.map((item) => ({
                                label: `${item.name} · ${item.quantity}×`,
                                value: rupiah(item.amount),
                            })),
                            {
                                label: 'Total',
                                value: rupiah(transaction.amount),
                                strong: true,
                            },
                        ]}
                    />
                    <DialogFooter>
                        <DialogClose asChild>
                            <Button type="button" variant="outline">
                                Tutup
                            </Button>
                        </DialogClose>
                        {canOpenOrder && transaction.channel !== 'pos' && (
                            <Button asChild>
                                <Link
                                    href={`/admin/orders?q=${encodeURIComponent(transaction.code)}`}
                                >
                                    Buka pesanan
                                    <ArrowRight
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                </Link>
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            )}
        </Dialog>
    );
}
