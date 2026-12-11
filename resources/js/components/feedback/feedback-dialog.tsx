import { useHttp } from '@inertiajs/react';
import {
    Bug,
    EyeOff,
    Lightbulb,
    MessageSquareHeart,
    Send,
    ThumbsDown,
    ThumbsUp,
} from 'lucide-react';
import { useId, useState } from 'react';
import { toast } from 'sonner';
import { PhotoPicker } from '@/components/photo-picker';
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
    ModalField,
    ModalGroup,
    ModalHead,
    ModalSwitch,
    modalTextareaClass,
} from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import { RATINGS } from '@/lib/feedback';
import { cn } from '@/lib/utils';
import { mute, store } from '@/routes/feedback';

/** Sent by the server after an activity it wants to ask about. */
export type FeedbackPrompt = { trigger: string; question: string };

type Form = {
    type: string | null;
    rating: number | null;
    message: string;
    photo: File | null;
    anonymous: boolean;
    page: string | null;
    device: 'phone' | 'computer';
    trigger: string | null;
};

const TYPES = [
    {
        value: 'suggestion',
        title: 'Saran',
        icon: Lightbulb,
        placeholder: 'Contoh: tambahin fitur cari berdasarkan harga.',
    },
    {
        value: 'criticism',
        title: 'Kritik',
        icon: ThumbsDown,
        placeholder: 'Contoh: tombol pesannya susah dicari.',
    },
    {
        value: 'bug',
        title: 'Ada yang error',
        icon: Bug,
        placeholder: 'Ceritakan apa yang kamu klik dan apa yang terjadi.',
    },
    {
        value: 'praise',
        title: 'Pujian',
        icon: ThumbsUp,
        placeholder: 'Contoh: pesannya cepat, nggak perlu antre.',
    },
];

const MAX_LENGTH = 1000;

const FAILED = 'Masukanmu belum terkirim. Coba lagi.';

export function FeedbackDialog({
    open,
    onOpenChange,
    prompt,
    page,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** Null when opened from a button. */
    prompt: FeedbackPrompt | null;
    page: string;
}) {
    const messageId = useId();
    const [failed, setFailed] = useState(false);
    const form = useHttp<Form, { message: string }>({
        type: prompt ? null : 'suggestion',
        rating: null,
        message: '',
        photo: null,
        anonymous: false,
        page,
        device:
            typeof window !== 'undefined' && window.innerWidth < 768
                ? 'phone'
                : 'computer',
        trigger: prompt?.trigger ?? null,
    });
    const { data, setData, errors, processing } = form;
    const type = TYPES.find((option) => option.value === data.type);
    const empty = data.rating === null && data.message.trim() === '';
    // A popup starts small and grows once they show interest.
    const full = prompt === null || data.rating !== null;

    const send = () => {
        setFailed(false);
        form.post(store().url, {
            onSuccess: ({ message }) => {
                onOpenChange(false);
                toast.success(message);
            },
            onHttpException: () => setFailed(true),
            onNetworkError: () => setFailed(true),
        }).catch(() => {});
    };

    const stopAsking = () => {
        onOpenChange(false);
        form.post(mute().url, {
            onSuccess: ({ message }) => toast.success(message),
        }).catch(() => {});
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => !processing && onOpenChange(next)}
        >
            <DialogContent showCloseButton={!processing}>
                <ModalHead icon={MessageSquareHeart}>
                    <DialogTitle>
                        {prompt?.question ?? 'Kritik & saran'}
                    </DialogTitle>
                    <DialogDescription>
                        Dibaca pembuat SmeCart dan admin sekolah.
                    </DialogDescription>
                </ModalHead>

                {!prompt && (
                    <ModalChoices
                        label="Mau menyampaikan apa?"
                        className="[&>div]:grid-cols-2"
                    >
                        {TYPES.map((option) => (
                            <ModalChoice
                                key={option.value}
                                name="feedback-type"
                                value={option.value}
                                checked={data.type === option.value}
                                onChange={(value) => setData('type', value)}
                                title={option.title}
                                icon={option.icon}
                            />
                        ))}
                    </ModalChoices>
                )}

                <RatingField
                    label={
                        prompt
                            ? 'Pilih satu'
                            : 'Penilaianmu untuk SmeCart (opsional)'
                    }
                    value={data.rating}
                    onChange={(rating) => setData('rating', rating)}
                />

                {full && (
                    <>
                        <ModalField
                            label={
                                prompt ? 'Alasannya (opsional)' : 'Ceritakan'
                            }
                            htmlFor={messageId}
                        >
                            <textarea
                                id={messageId}
                                data-slot="textarea"
                                rows={4}
                                maxLength={MAX_LENGTH}
                                value={data.message}
                                onChange={(event) =>
                                    setData('message', event.target.value)
                                }
                                placeholder={
                                    type?.placeholder ??
                                    'Apa yang sudah enak, dan apa yang perlu diperbaiki?'
                                }
                                aria-invalid={Boolean(errors.message)}
                                className={modalTextareaClass}
                            />
                        </ModalField>

                        {!prompt && (
                            <ModalGroup label="Tangkapan layar (opsional)">
                                <PhotoPicker
                                    files={data.photo ? [data.photo] : []}
                                    onFiles={(files) =>
                                        setData('photo', files[0] ?? null)
                                    }
                                    maxMegabytes={5}
                                />
                            </ModalGroup>
                        )}

                        <div className="flex items-center gap-2.5 rounded-[18px] bg-canvas px-3.5 py-3">
                            <EyeOff
                                className="size-[18px] shrink-0 text-subtle"
                                aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                                <p className="text-[13px] font-bold text-ink">
                                    Kirim tanpa nama
                                </p>
                                <p className="text-[11px] leading-4 font-medium text-subtle">
                                    Namamu tidak disimpan, hanya peranmu.
                                </p>
                            </div>
                            <ModalSwitch
                                label="Kirim tanpa nama"
                                checked={data.anonymous}
                                onChange={(checked) =>
                                    setData('anonymous', checked)
                                }
                            />
                        </div>
                    </>
                )}

                {(failed || form.hasErrors) && (
                    <p
                        role="alert"
                        className="text-xs font-semibold text-danger"
                    >
                        {Object.values(errors)[0] ?? FAILED}
                    </p>
                )}

                <DialogFooter>
                    {prompt && (
                        <button
                            type="button"
                            onClick={stopAsking}
                            disabled={processing}
                            className="mr-auto rounded-full !px-0 !text-xs font-semibold text-subtle underline-offset-2 hover:text-ink hover:underline focus-visible:ring-2 focus-visible:ring-brand focus-visible:outline-none max-sm:order-last max-sm:!h-8 max-sm:!flex-none max-sm:basis-full"
                        >
                            Jangan tanya lagi
                        </button>
                    )}
                    <DialogClose asChild>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={processing}
                        >
                            {prompt ? 'Nanti saja' : 'Batal'}
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        onClick={send}
                        disabled={processing || empty}
                        data-test="send-feedback-button"
                    >
                        {processing ? (
                            <Spinner className="size-4" />
                        ) : (
                            <Send className="size-4" aria-hidden="true" />
                        )}
                        Kirim
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function RatingField({
    label,
    value,
    onChange,
}: {
    label: string;
    value: number | null;
    onChange: (value: number) => void;
}) {
    return (
        <fieldset className="flex min-w-0 flex-col">
            <legend className="mb-2 text-xs font-bold text-subtle">
                {label}
            </legend>
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {RATINGS.map(({ value: rating, label: name, icon: Icon }) => (
                    <label
                        key={rating}
                        className={cn(
                            'flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-[18px] border px-1 py-2.5 text-center text-[11px] leading-[14px] font-semibold transition-colors has-focus-visible:ring-2 has-focus-visible:ring-brand/35',
                            value === rating
                                ? 'border-brand bg-brand-soft text-brand'
                                : 'border-line bg-white text-subtle hover:bg-canvas hover:text-ink',
                        )}
                    >
                        <input
                            type="radio"
                            name="feedback-rating"
                            value={rating}
                            checked={value === rating}
                            onChange={() => onChange(rating)}
                            className="sr-only"
                        />
                        <Icon className="size-6" aria-hidden="true" />
                        {name}
                    </label>
                ))}
            </div>
        </fieldset>
    );
}
