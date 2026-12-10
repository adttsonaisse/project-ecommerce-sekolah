import { router } from '@inertiajs/react';
import { OctagonAlert } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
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
import { ModalHead, ModalNotice } from '@/components/ui/modal-kit';
import type { ModalTone } from '@/components/ui/modal-kit';
import { Spinner } from '@/components/ui/spinner';

/** A button that asks first, then posts. */
export function ConfirmDialog({
    icon,
    tone = 'brand',
    title,
    description,
    url,
    data = {},
    body,
    submitLabel,
    disabled = false,
    children,
}: {
    icon: LucideIcon;
    tone?: ModalTone;
    title: string;
    description: string;
    url: string;
    data?: Record<string, number | string>;
    body?: ReactNode;
    submitLabel: string;
    disabled?: boolean;
    children: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string>();

    const submit = () =>
        router.post(url, data, {
            preserveScroll: true,
            onStart: () => setSaving(true),
            onFinish: () => setSaving(false),
            onSuccess: () => setOpen(false),
            onError: (errors) => setError(Object.values(errors)[0]),
        });

    return (
        <Dialog
            open={open}
            onOpenChange={(next) => {
                setOpen(next);
                setError(undefined);
            }}
        >
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent>
                <ModalHead icon={icon} tone={tone}>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </ModalHead>
                {body}
                {error && (
                    <ModalNotice icon={OctagonAlert} tone="danger">
                        {error}
                    </ModalNotice>
                )}
                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="outline">
                            Kembali
                        </Button>
                    </DialogClose>
                    <Button
                        type="button"
                        variant={tone === 'danger' ? 'destructive' : 'default'}
                        onClick={submit}
                        disabled={saving || disabled}
                    >
                        {saving && <Spinner className="size-4" />}
                        {submitLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
