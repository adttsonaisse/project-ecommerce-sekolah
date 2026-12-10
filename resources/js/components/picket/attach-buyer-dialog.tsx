import { Check, Search, UserRound, UserRoundPlus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
} from '@/components/ui/dialog';
import { ModalHead } from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { avatarTone, initialsOf } from '@/lib/avatar-tone';
import { cn } from '@/lib/utils';
import { search } from '@/routes/picket/buyers';

export type Buyer = { id: number; name: string; meta: string };

/** SmeCart "Picket POS · Attach Buyer": link a counter sale to an account. */
export function AttachBuyerDialog({
    buyer,
    onBuyer,
}: {
    buyer: Buyer | null;
    onBuyer: (buyer: Buyer | null) => void;
}) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <div className="flex items-center gap-2">
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full bg-canvas px-4 py-2.5 text-left transition-colors hover:bg-line/70 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    {buyer ? (
                        <UserRound
                            className="size-4 shrink-0 text-brand"
                            aria-hidden="true"
                        />
                    ) : (
                        <UserRoundPlus
                            className="size-4 shrink-0 text-ink"
                            aria-hidden="true"
                        />
                    )}
                    <span className="min-w-0 flex-1 truncate text-[13px] font-bold text-ink">
                        {buyer ? buyer.name : 'Pilih pembeli'}
                        <span className="font-medium text-subtle">
                            {buyer
                                ? buyer.meta && ` · ${buyer.meta}`
                                : ' · opsional'}
                        </span>
                    </span>
                </button>
                {buyer && (
                    <button
                        type="button"
                        aria-label="Lepas pembeli"
                        onClick={() => onBuyer(null)}
                        className="grid size-9 shrink-0 place-items-center rounded-full bg-canvas text-subtle transition-colors hover:bg-line/70 hover:text-ink focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                    >
                        <X className="size-3.5" aria-hidden="true" />
                    </button>
                )}
            </div>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent>
                    <PickBuyer
                        current={buyer}
                        onPick={(picked) => {
                            onBuyer(picked);
                            setOpen(false);
                        }}
                    />
                </DialogContent>
            </Dialog>
        </>
    );
}

function PickBuyer({
    current,
    onPick,
}: {
    current: Buyer | null;
    onPick: (buyer: Buyer) => void;
}) {
    const [query, setQuery] = useState('');
    const [found, setFound] = useState<{ query: string; buyers: Buyer[] }>({
        query: '',
        buyers: [],
    });
    const [failed, setFailed] = useState(false);
    const [picked, setPicked] = useState<Buyer | null>(current);
    const text = query.trim();

    useEffect(() => {
        if (text.length < 2) {
            return;
        }

        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const response = await fetch(
                    search({ query: { q: text } }).url,
                    {
                        headers: { Accept: 'application/json' },
                        credentials: 'same-origin',
                        signal: controller.signal,
                    },
                );

                if (!response.ok) {
                    throw new Error();
                }

                const data = (await response.json()) as { buyers: Buyer[] };

                setFound({ query: text, buyers: data.buyers });
                setFailed(false);
            } catch {
                if (!controller.signal.aborted) {
                    setFailed(true);
                }
            }
        }, 250);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [text]);

    const loading = text.length >= 2 && found.query !== text && !failed;
    const buyers =
        text.length >= 2 ? found.buyers : current !== null ? [current] : [];

    return (
        <>
            <ModalHead icon={UserRoundPlus}>
                <DialogTitle>Pilih pembeli</DialogTitle>
                <DialogDescription>
                    Opsional · pembeli bisa melihat belanja ini di SmeCart
                </DialogDescription>
            </ModalHead>

            <label className="flex h-11 items-center gap-2 rounded-full border border-line bg-white px-4 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/20">
                {loading ? (
                    <Spinner className="size-4 shrink-0" />
                ) : (
                    <Search
                        className="size-4 shrink-0 text-subtle"
                        aria-hidden="true"
                    />
                )}
                <input
                    value={query}
                    onChange={(event) => {
                        setQuery(event.target.value);
                        setFailed(false);
                    }}
                    placeholder="Cari nama atau NIS"
                    aria-label="Cari pembeli"
                    className="min-w-0 flex-1 bg-transparent text-[13px] font-medium text-ink outline-none placeholder:text-subtle"
                />
            </label>

            <div
                role="radiogroup"
                aria-label="Hasil pencarian"
                className="flex min-h-32 flex-col gap-2"
            >
                {buyers.map((buyer) => {
                    const tone = avatarTone(buyer.id);
                    const active = picked?.id === buyer.id;

                    return (
                        <button
                            key={buyer.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => setPicked(buyer)}
                            className={cn(
                                'flex items-center gap-3 rounded-[20px] border px-3.5 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/35',
                                active
                                    ? 'border-brand bg-brand-soft'
                                    : 'border-line hover:bg-canvas',
                            )}
                        >
                            <span
                                className="grid size-9 shrink-0 place-items-center rounded-full text-xs font-extrabold"
                                style={{
                                    backgroundColor: tone.background,
                                    color: tone.color,
                                }}
                                aria-hidden="true"
                            >
                                {initialsOf(buyer.name)}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block truncate text-[13px] font-bold text-ink">
                                    {buyer.name}
                                </span>
                                <span className="block truncate text-xs font-medium text-subtle">
                                    {buyer.meta}
                                </span>
                            </span>
                            {active && (
                                <Check
                                    className="size-4 shrink-0 text-brand"
                                    aria-hidden="true"
                                />
                            )}
                        </button>
                    );
                })}
                {buyers.length === 0 && (
                    <p className="py-8 text-center text-xs font-medium text-subtle">
                        {failed
                            ? 'Pencarian gagal. Coba lagi.'
                            : text.length < 2
                              ? 'Ketik minimal 2 huruf nama atau angka NIS.'
                              : loading
                                ? 'Mencari…'
                                : 'Tidak ada pembeli yang cocok.'}
                    </p>
                )}
            </div>

            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Lewati
                    </Button>
                </DialogClose>
                <Button
                    type="button"
                    disabled={picked === null}
                    onClick={() => picked && onPick(picked)}
                >
                    <Check className="size-4" aria-hidden="true" />
                    Pilih pembeli
                </Button>
            </DialogFooter>
        </>
    );
}
