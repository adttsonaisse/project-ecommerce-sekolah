import { router } from '@inertiajs/react';
import { Check, Clock4 } from 'lucide-react';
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
    ModalHead,
    ModalSwitch,
    modalInputClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { hours as saveHours } from '@/routes/admin-jurusan/unit';

type Slot = { open: string; close: string };
type Day = 'mon_thu' | 'fri' | 'sat' | 'sun';

export type OpeningHours = Record<Day, Slot | null>;

export const OPENING_DAYS: { key: Day; label: string }[] = [
    { key: 'mon_thu', label: 'Senin – Kamis' },
    { key: 'fri', label: 'Jumat' },
    { key: 'sat', label: 'Sabtu' },
    { key: 'sun', label: 'Minggu' },
];

const SUGGESTED: OpeningHours = {
    mon_thu: { open: '07:00', close: '14:00' },
    fri: { open: '07:00', close: '11:00' },
    sat: null,
    sun: null,
};

/** SmeCart "Dept POS · Opening Hours". */
export function OpeningHoursDialog({
    unitName,
    hours,
    cutoff,
    children,
}: {
    unitName: string;
    hours: OpeningHours | null;
    cutoff: string | null;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-[560px]">
                <ModalHead icon={Clock4}>
                    <DialogTitle>Jam buka</DialogTitle>
                    <DialogDescription>
                        Kapan {unitName} menerima pesanan di SmeCart
                    </DialogDescription>
                </ModalHead>
                <HoursBody
                    hours={hours}
                    cutoff={cutoff}
                    onDone={() => setOpen(false)}
                />
            </DialogContent>
        </Dialog>
    );
}

function HoursBody({
    hours,
    cutoff,
    onDone,
}: {
    hours: OpeningHours | null;
    cutoff: string | null;
    onDone: () => void;
}) {
    const [week, setWeek] = useState<OpeningHours>(hours ?? SUGGESTED);
    const [limit, setLimit] = useState(cutoff ?? '');
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const setDay = (day: Day, slot: Slot | null) =>
        setWeek((current) => ({ ...current, [day]: slot }));

    const submit = () =>
        router.put(
            saveHours().url,
            { hours: week, pre_order_cutoff: limit || null },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: onDone,
                onError: setErrors,
            },
        );

    return (
        <>
            <div className="flex flex-col divide-y divide-line">
                {OPENING_DAYS.map(({ key, label }) => {
                    const slot = week[key];
                    const error =
                        errors[`hours.${key}.close`] ??
                        errors[`hours.${key}.open`];

                    return (
                        <div
                            key={key}
                            className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5"
                        >
                            <span className="min-w-28 flex-1 text-[13px] font-bold text-ink">
                                {label}
                            </span>
                            <ModalSwitch
                                label={`${label} buka`}
                                checked={slot !== null}
                                onChange={(on) =>
                                    setDay(
                                        key,
                                        on
                                            ? (SUGGESTED[key] ??
                                                  SUGGESTED.mon_thu)
                                            : null,
                                    )
                                }
                            />
                            {slot ? (
                                <span className="flex items-center gap-2">
                                    {(['open', 'close'] as const).map(
                                        (field) => (
                                            <input
                                                key={field}
                                                type="time"
                                                aria-label={`${label}, jam ${field === 'open' ? 'buka' : 'tutup'}`}
                                                value={slot[field]}
                                                onChange={(event) =>
                                                    setDay(key, {
                                                        ...slot,
                                                        [field]:
                                                            event.target.value,
                                                    })
                                                }
                                                className={cn(
                                                    modalInputClass,
                                                    'h-10 w-[132px] px-3 tabular-nums',
                                                )}
                                            />
                                        ),
                                    )}
                                </span>
                            ) : (
                                <span className="flex h-10 w-[272px] items-center text-[13px] font-semibold text-subtle max-sm:w-auto">
                                    Tutup
                                </span>
                            )}
                            <InputError message={error} className="w-full" />
                        </div>
                    );
                })}
            </div>
            <InputError message={errors.hours} />

            <ModalChoices label="Batas waktu pre-order" columns={2}>
                <ModalChoice
                    name="cutoff"
                    value="09:00"
                    checked={limit !== ''}
                    onChange={() => setLimit(cutoff ?? '09:00')}
                    title={`Sebelum istirahat 1 · ${(cutoff ?? '09:00').replace(':', '.')}`}
                />
                <ModalChoice
                    name="cutoff"
                    value=""
                    checked={limit === ''}
                    onChange={() => setLimit('')}
                    title="Tanpa batas"
                />
            </ModalChoices>

            <DialogFooter>
                <DialogClose asChild>
                    <Button type="button" variant="outline">
                        Batal
                    </Button>
                </DialogClose>
                <Button type="button" onClick={submit} disabled={saving}>
                    {saving ? (
                        <Spinner className="size-4" />
                    ) : (
                        <Check className="size-4" aria-hidden="true" />
                    )}
                    Simpan jam
                </Button>
            </DialogFooter>
        </>
    );
}
