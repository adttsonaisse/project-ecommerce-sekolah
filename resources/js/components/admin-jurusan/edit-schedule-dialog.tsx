import { router } from '@inertiajs/react';
import { CalendarDays, Check, Info } from 'lucide-react';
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
    ModalNotice,
    modalInputClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';
import { schedule } from '@/routes/admin-jurusan/officers';

export type ScheduleDay = {
    day: string;
    date_label: string;
    weekday: number;
    is_today: boolean;
    is_set: boolean;
    starts_at: string | null;
    ends_at: string | null;
};

type Hours = { starts_at: string; ends_at: string } | null;

const suggested = (weekday: number): NonNullable<Hours> => ({
    starts_at: '07:00',
    ends_at: weekday === 5 ? '11:00' : '14:00',
});

/** SmeCart "Dept Picket Officer · Edit Schedule". */
export function EditScheduleDialog({
    officer,
    unitName,
    days,
    children,
}: {
    officer: { id: number; name: string };
    unitName: string;
    days: ScheduleDay[];
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="sm:max-w-[760px]">
                <ModalHead icon={CalendarDays}>
                    <DialogTitle>Ubah jadwal piket</DialogTitle>
                    <DialogDescription>
                        {officer.name} · minggu {days[0]?.date_label} –{' '}
                        {days.at(-1)?.date_label}
                    </DialogDescription>
                </ModalHead>
                <ScheduleBody
                    officer={officer}
                    unitName={unitName}
                    days={days}
                    onDone={() => setOpen(false)}
                />
            </DialogContent>
        </Dialog>
    );
}

function ScheduleBody({
    officer,
    unitName,
    days,
    onDone,
}: {
    officer: { id: number; name: string };
    unitName: string;
    days: ScheduleDay[];
    onDone: () => void;
}) {
    const [week, setWeek] = useState<Record<number, Hours>>(() =>
        Object.fromEntries(
            days.map((day) => [
                day.weekday,
                day.starts_at && day.ends_at
                    ? { starts_at: day.starts_at, ends_at: day.ends_at }
                    : day.is_set
                      ? null
                      : suggested(day.weekday),
            ]),
        ),
    );
    const [selected, setSelected] = useState(
        (days.find((day) => day.is_today) ?? days[0]).weekday,
    );
    const [repeat, setRepeat] = useState<'week' | 'always'>('always');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | undefined>();

    const setDay = (weekday: number, hours: Hours) =>
        setWeek((current) => ({ ...current, [weekday]: hours }));
    const off = days.filter((day) => week[day.weekday] === null);
    const active = days.find((day) => day.weekday === selected) ?? days[0];
    const activeHours = week[active.weekday];

    const submit = () =>
        router.put(
            schedule(officer.id).url,
            {
                repeat,
                days: days.map((day) => ({
                    weekday: day.weekday,
                    starts_at: week[day.weekday]?.starts_at ?? null,
                    ends_at: week[day.weekday]?.ends_at ?? null,
                })),
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: onDone,
                onError: (errors) => setError(Object.values(errors)[0]),
            },
        );

    return (
        <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {days.map((day) => {
                    const hours = week[day.weekday];
                    const dark = day.is_today && hours !== null;

                    return (
                        <button
                            key={day.weekday}
                            type="button"
                            aria-pressed={selected === day.weekday}
                            onClick={() => {
                                setSelected(day.weekday);

                                if (hours === null) {
                                    setDay(day.weekday, suggested(day.weekday));
                                }
                            }}
                            className={cn(
                                'flex min-w-0 flex-col gap-1 rounded-[20px] border p-3.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-brand/35',
                                hours === null
                                    ? 'border-dashed border-[#CBD5E1] bg-white hover:bg-canvas'
                                    : dark
                                      ? 'border-transparent bg-ink'
                                      : 'border-transparent bg-brand-soft',
                                selected === day.weekday &&
                                    'ring-2 ring-brand ring-offset-2',
                            )}
                        >
                            <span
                                className={cn(
                                    'text-xs font-bold',
                                    dark ? 'text-white' : 'text-subtle',
                                )}
                            >
                                {day.day} · {day.date_label}
                            </span>
                            <span
                                className={cn(
                                    'text-[13px] font-extrabold tabular-nums',
                                    dark ? 'text-white' : 'text-ink',
                                )}
                            >
                                {hours
                                    ? `${hours.starts_at} – ${hours.ends_at}`
                                    : 'Libur'}
                            </span>
                            <span
                                className={cn(
                                    'truncate text-[11px] font-semibold',
                                    hours === null
                                        ? 'text-subtle'
                                        : dark
                                          ? 'text-[#A5B4FC]'
                                          : 'text-brand',
                                )}
                            >
                                {hours === null
                                    ? 'Ketuk untuk menambah'
                                    : day.is_today
                                      ? 'Hari ini'
                                      : unitName}
                            </span>
                        </button>
                    );
                })}
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-[20px] bg-canvas px-4 py-3">
                <span className="min-w-28 flex-1 text-[13px] font-bold text-ink">
                    {active.day} · {active.date_label}
                </span>
                {activeHours ? (
                    <>
                        {(['starts_at', 'ends_at'] as const).map((field) => (
                            <input
                                key={field}
                                type="time"
                                aria-label={
                                    field === 'starts_at'
                                        ? 'Jam mulai'
                                        : 'Jam selesai'
                                }
                                value={activeHours[field]}
                                onChange={(event) =>
                                    setDay(active.weekday, {
                                        ...activeHours,
                                        [field]: event.target.value,
                                    })
                                }
                                className={cn(
                                    modalInputClass,
                                    'h-10 w-[132px] px-3 tabular-nums',
                                )}
                            />
                        ))}
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setDay(active.weekday, null)}
                        >
                            Liburkan
                        </Button>
                    </>
                ) : (
                    <span className="text-[13px] font-semibold text-subtle">
                        Libur
                    </span>
                )}
            </div>

            <ModalChoices label="Ulangi" columns={2}>
                <ModalChoice
                    name="repeat"
                    value="week"
                    checked={repeat === 'week'}
                    onChange={() => setRepeat('week')}
                    title="Minggu ini saja"
                />
                <ModalChoice
                    name="repeat"
                    value="always"
                    checked={repeat === 'always'}
                    onChange={() => setRepeat('always')}
                    title="Setiap minggu sampai semester selesai"
                />
            </ModalChoices>

            {off.length > 0 && (
                <ModalNotice icon={Info} tone="warning">
                    {off.map((day) => day.day).join(', ')} belum ada petugas
                    yang bertugas di {unitName}.
                </ModalNotice>
            )}
            <InputError message={error} />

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
                    Simpan jadwal
                </Button>
            </DialogFooter>
        </>
    );
}
