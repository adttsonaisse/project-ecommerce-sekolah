import { router } from '@inertiajs/react';
import { Info, Pause } from 'lucide-react';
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
    ModalField,
    ModalGroup,
    ModalHead,
    ModalNotice,
    ModalPill,
} from '@/components/ui/modal-kit';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';

const inputClass =
    'h-11 w-full rounded-full border border-line bg-white px-4 text-[13px] font-medium text-ink outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/20';

/** SmeCart "Pause Store" and "Pause Sales". */
export function PauseSalesDialog({
    title,
    description,
    durations,
    messageLabel,
    messagePlaceholder,
    messageOptions,
    notice,
    submitLabel,
    url,
    children,
}: {
    title: string;
    description: string;
    /** "date" also asks for the day to reopen. */
    durations: { value: string; label: string }[];
    messageLabel: string;
    messagePlaceholder?: string;
    /** Ready-made messages to pick from instead of typing one. */
    messageOptions?: string[];
    notice?: ReactNode;
    submitLabel: string;
    url: string;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [duration, setDuration] = useState(durations[0].value);
    const [until, setUntil] = useState('');
    const [message, setMessage] = useState(messageOptions?.[0] ?? '');
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const submit = () =>
        router.post(
            url,
            {
                duration,
                message: message.trim(),
                ...(duration === 'date' ? { until } : {}),
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setOpen(false),
                onError: setErrors,
            },
        );

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent>
                <ModalHead icon={Pause} tone="warning">
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </ModalHead>

                <ModalGroup label="Berapa lama?">
                    <div className="flex flex-wrap gap-2">
                        {durations.map((option) => (
                            <ModalPill
                                key={option.value}
                                tone="ink"
                                selected={duration === option.value}
                                onClick={() => setDuration(option.value)}
                            >
                                {option.label}
                            </ModalPill>
                        ))}
                    </div>
                </ModalGroup>

                {duration === 'date' && (
                    <ModalField label="Buka lagi tanggal" htmlFor="pause-until">
                        <input
                            id="pause-until"
                            type="date"
                            value={until}
                            onChange={(event) => setUntil(event.target.value)}
                            className={inputClass}
                        />
                        <InputError message={errors.until} />
                    </ModalField>
                )}

                <ModalField label={messageLabel} htmlFor="pause-message">
                    {messageOptions ? (
                        <Select value={message} onValueChange={setMessage}>
                            <SelectTrigger
                                id="pause-message"
                                className="h-11 w-full"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {messageOptions.map((option) => (
                                    <SelectItem key={option} value={option}>
                                        {option}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    ) : (
                        <input
                            id="pause-message"
                            value={message}
                            maxLength={255}
                            onChange={(event) => setMessage(event.target.value)}
                            placeholder={messagePlaceholder}
                            className={inputClass}
                        />
                    )}
                    <InputError message={errors.message} />
                </ModalField>

                {notice && (
                    <ModalNotice icon={Info} tone="info">
                        {notice}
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
                        disabled={saving || (duration === 'date' && !until)}
                    >
                        {saving ? (
                            <Spinner className="size-4" />
                        ) : (
                            <Pause className="size-4" aria-hidden="true" />
                        )}
                        {submitLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

/** "Open again Monday" style line for a paused store or unit. */
export function pauseStatus(pause: {
    until: string | null;
    message: string | null;
}): string {
    const until = pause.until
        ? `Buka lagi ${new Date(pause.until).toLocaleString('id-ID', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              hour: '2-digit',
              minute: '2-digit',
          })}`
        : 'Tutup sampai dibuka lagi';

    return pause.message ? `${until} · “${pause.message}”` : until;
}
