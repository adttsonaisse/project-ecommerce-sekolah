import { cn } from '@/lib/utils';

/** The note a buyer left for the seller on one line of an order. */
export function BuyerNote({
    note,
    className,
}: {
    note: string | null | undefined;
    className?: string;
}) {
    if (!note) {
        return null;
    }

    return (
        <p
            className={cn(
                'text-xs leading-5 font-medium break-words text-subtle',
                className,
            )}
        >
            <span className="font-bold text-ink">Catatan:</span> {note}
        </p>
    );
}
