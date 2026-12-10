import { router } from '@inertiajs/react';
import {
    CheckCircle2,
    CircleAlert,
    Info,
    LogOut,
    TriangleAlert,
} from 'lucide-react';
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
    DialogTrigger,
} from '@/components/ui/dialog';
import { ModalField, ModalHead, ModalNotice } from '@/components/ui/modal-kit';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { end, show } from '@/routes/picket/shift';

type Shift = {
    transactions: number;
    online_orders: number;
    expected_cash: number;
};

/** SmeCart "Picket · End Shift": count the drawer, then sign out. */
export function EndShiftDialog({
    orders,
    reportOpen,
}: {
    orders: { status: { code: string } }[];
    /** Today's report has not been sent. */
    reportOpen: boolean;
}) {
    const [open, setOpen] = useState(false);
    const [shift, setShift] = useState<Shift | null>(null);
    const [failed, setFailed] = useState(false);
    const [counted, setCounted] = useState('');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | undefined>();

    const load = async () => {
        setShift(null);
        setFailed(false);

        try {
            const response = await fetch(show().url, {
                headers: { Accept: 'application/json' },
                credentials: 'same-origin',
            });

            if (!response.ok) {
                throw new Error();
            }

            setShift((await response.json()) as Shift);
        } catch {
            setFailed(true);
        }
    };

    const cash = counted === '' ? null : Number(counted);
    const difference = shift && cash !== null ? cash - shift.expected_cash : 0;
    const ready = orders.filter(
        ({ status }) => status.code === 'sent' || status.code === 'ready',
    ).length;

    const submit = () =>
        router.post(
            end().url,
            { counted_cash: cash },
            {
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onError: (errors) => setError(Object.values(errors)[0]),
            },
        );

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);

                if (next) {
                    setCounted('');
                    setError(undefined);
                    void load();
                }
            }}
        >
            <DialogTrigger asChild>
                <button
                    type="button"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-[18px] text-[13px] font-bold text-white transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none"
                >
                    <LogOut className="size-4" aria-hidden="true" />
                    Akhiri shift
                </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[520px]">
                <ModalHead icon={LogOut}>
                    <DialogTitle>Akhiri shift?</DialogTitle>
                    <DialogDescription>
                        Hitung uang di laci sebelum keluar
                    </DialogDescription>
                </ModalHead>

                {failed ? (
                    <ModalNotice icon={CircleAlert} tone="danger">
                        Data shift gagal dimuat. Tutup lalu coba lagi.
                    </ModalNotice>
                ) : shift === null ? (
                    <div className="grid grid-cols-3 gap-2">
                        {[0, 1, 2].map((key) => (
                            <Skeleton
                                key={key}
                                className="h-[66px] rounded-[18px]"
                            />
                        ))}
                    </div>
                ) : (
                    <dl className="grid grid-cols-3 gap-2">
                        {[
                            {
                                label: 'Transaksi',
                                value: String(shift.transactions),
                            },
                            {
                                label: 'Uang seharusnya',
                                value: formatRupiah(shift.expected_cash),
                            },
                            {
                                label: 'Pesanan online',
                                value: String(shift.online_orders),
                            },
                        ].map((tile) => (
                            <div
                                key={tile.label}
                                className="flex min-w-0 flex-col gap-0.5 rounded-[18px] bg-canvas px-3.5 py-3"
                            >
                                <dt className="truncate text-[11px] font-semibold text-subtle">
                                    {tile.label}
                                </dt>
                                <dd className="text-lg font-extrabold break-words text-ink tabular-nums max-sm:text-sm">
                                    {tile.value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                )}

                <ModalField label="Uang di laci" htmlFor="shift-cash">
                    <div className="flex h-12 items-center gap-2 rounded-full border border-line bg-white px-[18px] focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/20">
                        <span className="text-[15px] font-bold text-subtle">
                            Rp
                        </span>
                        <input
                            id="shift-cash"
                            inputMode="numeric"
                            value={
                                cash === null
                                    ? ''
                                    : cash.toLocaleString('id-ID')
                            }
                            onChange={(event) =>
                                setCounted(
                                    event.target.value
                                        .replace(/\D/g, '')
                                        .slice(0, 9),
                                )
                            }
                            placeholder="0"
                            className="min-w-0 flex-1 bg-transparent text-lg font-extrabold text-ink outline-none placeholder:text-[#CBD5E1]"
                        />
                    </div>
                    <InputError message={error} />
                </ModalField>

                {shift && cash !== null && (
                    <p
                        role="status"
                        className={cn(
                            'flex items-center gap-2 text-xs font-bold',
                            difference === 0
                                ? 'text-[#15803D]'
                                : 'text-[#B45309]',
                        )}
                    >
                        {difference === 0 ? (
                            <CheckCircle2
                                className="size-4 shrink-0"
                                aria-hidden="true"
                            />
                        ) : (
                            <TriangleAlert
                                className="size-4 shrink-0"
                                aria-hidden="true"
                            />
                        )}
                        {difference === 0
                            ? 'Uang cocok dengan penjualan yang tercatat'
                            : `Uang ${difference < 0 ? 'kurang' : 'lebih'} ${formatRupiah(Math.abs(difference))} dari catatan. Admin jurusan akan melihat selisihnya.`}
                    </p>
                )}

                {reportOpen && (
                    <ModalNotice icon={TriangleAlert} tone="warning">
                        Laporan hari ini belum dikirim.
                    </ModalNotice>
                )}
                {ready > 0 && (
                    <ModalNotice icon={Info}>
                        {ready} pesanan online yang siap diambil diteruskan ke
                        petugas berikutnya.
                    </ModalNotice>
                )}

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Batal
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        onClick={submit}
                        disabled={saving || shift === null || cash === null}
                    >
                        {saving ? (
                            <Spinner className="size-4" />
                        ) : (
                            <LogOut className="size-4" aria-hidden="true" />
                        )}
                        Akhiri shift
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
