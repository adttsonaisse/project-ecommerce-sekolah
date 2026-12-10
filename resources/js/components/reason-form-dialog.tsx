import { Form } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import { Info, X } from 'lucide-react';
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
    ModalHead,
    ModalNotice,
    ModalReason,
    OTHER_REASON,
    joinReason,
} from '@/components/ui/modal-kit';
import type { ModalTone } from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';
import type { RouteFormDefinition } from '@/wayfinder';

/**
 * SmeCart "Reject / Decline / Remove" popup: preset reasons as radio cards
 * plus a message, sent to the backend as one text field.
 */
export function ReasonFormDialog({
    trigger,
    form,
    field,
    title,
    description,
    reasons,
    reasonLabel = 'Alasan',
    messageLabel,
    messagePlaceholder,
    notice,
    before,
    submitLabel,
    icon = X,
    submitIcon: SubmitIcon = X,
    tone = 'danger',
    open,
    onOpenChange,
}: {
    trigger?: ReactNode;
    form: RouteFormDefinition<'post' | 'patch' | 'put'>;
    field: string;
    title: ReactNode;
    description?: ReactNode;
    reasons: string[];
    reasonLabel?: ReactNode;
    messageLabel: ReactNode;
    messagePlaceholder?: string;
    notice?: ReactNode;
    before?: ReactNode;
    submitLabel: ReactNode;
    icon?: LucideIcon;
    submitIcon?: LucideIcon;
    tone?: ModalTone;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}) {
    const choices = reasons.includes(OTHER_REASON)
        ? reasons
        : [...reasons, OTHER_REASON];
    const [reason, setReason] = useState(choices[0]);
    const [message, setMessage] = useState('');
    const value = joinReason(reason, message);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
            <DialogContent>
                <Form
                    {...form}
                    disableWhileProcessing
                    onSuccess={() => onOpenChange?.(false)}
                    className="contents"
                >
                    {({ processing, errors }) => (
                        <>
                            <ModalHead icon={icon} tone={tone}>
                                <DialogTitle>{title}</DialogTitle>
                                {description && (
                                    <DialogDescription>
                                        {description}
                                    </DialogDescription>
                                )}
                            </ModalHead>
                            {before}
                            <ModalReason
                                name={`${field}-choice`}
                                label={reasonLabel}
                                reasons={choices}
                                reason={reason}
                                onReason={setReason}
                                message={message}
                                onMessage={setMessage}
                                messageLabel={messageLabel}
                                messagePlaceholder={messagePlaceholder}
                            />
                            <input type="hidden" name={field} value={value} />
                            <InputError
                                message={
                                    errors[field] ?? Object.values(errors)[0]
                                }
                            />
                            {notice && (
                                <ModalNotice icon={Info}>{notice}</ModalNotice>
                            )}
                            <DialogFooter>
                                <DialogClose asChild>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={processing}
                                    >
                                        Batal
                                    </Button>
                                </DialogClose>
                                <Button
                                    type="submit"
                                    variant={
                                        tone === 'danger'
                                            ? 'destructive'
                                            : 'secondary'
                                    }
                                    disabled={processing || value === ''}
                                >
                                    {processing ? (
                                        <Spinner className="size-4" />
                                    ) : (
                                        <SubmitIcon
                                            className="size-4"
                                            aria-hidden
                                        />
                                    )}
                                    {submitLabel}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}
