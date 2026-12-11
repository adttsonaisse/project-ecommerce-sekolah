import * as React from 'react';
import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import {
    ModalCloseButton,
    ModalGrabber,
    ModalVariantContext,
    alertActionsClass,
    alertDescriptionClass,
    alertTitleClass,
    modalActionsClass,
    modalDescriptionClass,
    modalOverlayClass,
    modalPanelClass,
    modalTitleClass,
    useModalVariant,
} from '@/components/ui/modal-kit';
import type { ModalVariant } from '@/components/ui/modal-kit';
import { cn } from '@/lib/utils';

function AlertDialog({
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Root>) {
    return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />;
}

function AlertDialogTrigger({
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Trigger>) {
    return (
        <AlertDialogPrimitive.Trigger
            data-slot="alert-dialog-trigger"
            {...props}
        />
    );
}

function AlertDialogPortal({
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Portal>) {
    return (
        <AlertDialogPrimitive.Portal
            data-slot="alert-dialog-portal"
            {...props}
        />
    );
}

function AlertDialogOverlay({
    className,
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>) {
    return (
        <AlertDialogPrimitive.Overlay
            data-slot="alert-dialog-overlay"
            className={cn(
                modalOverlayClass,
                className,
            )}
            {...props}
        />
    );
}

function AlertDialogContent({
    className,
    children,
    variant = 'alert',
    showCloseButton = variant !== 'alert',
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content> & {
    showCloseButton?: boolean;
    /** "alert" is a short yes/no question; use "modal" when it holds a form or a summary. */
    variant?: ModalVariant;
}) {
    return (
        <AlertDialogPortal>
            <AlertDialogOverlay />
            <AlertDialogPrimitive.Content
                data-slot="alert-dialog-content"
                data-variant={variant}
                className={cn(modalPanelClass(variant), className)}
                {...props}
            >
                {variant !== 'alert' && <ModalGrabber />}
                <ModalVariantContext.Provider value={variant}>
                    {children}
                </ModalVariantContext.Provider>
                {showCloseButton && (
                    <AlertDialogPrimitive.Cancel asChild>
                        <ModalCloseButton />
                    </AlertDialogPrimitive.Cancel>
                )}
            </AlertDialogPrimitive.Content>
        </AlertDialogPortal>
    );
}

function AlertDialogFooter({
    className,
    ...props
}: React.ComponentProps<'div'>) {
    const variant = useModalVariant();

    return (
        <div
            data-slot="alert-dialog-footer"
            className={cn(
                variant === 'alert' ? alertActionsClass : modalActionsClass,
                className,
            )}
            {...props}
        />
    );
}

function AlertDialogTitle({
    className,
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
    const variant = useModalVariant();

    return (
        <AlertDialogPrimitive.Title
            data-slot="alert-dialog-title"
            className={cn(
                variant === 'alert' ? alertTitleClass : modalTitleClass,
                className,
            )}
            {...props}
        />
    );
}

function AlertDialogDescription({
    className,
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
    const variant = useModalVariant();

    return (
        <AlertDialogPrimitive.Description
            data-slot="alert-dialog-description"
            className={cn(
                variant === 'alert'
                    ? alertDescriptionClass
                    : modalDescriptionClass,
                className,
            )}
            {...props}
        />
    );
}

function AlertDialogAction({
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Action>) {
    return (
        <AlertDialogPrimitive.Action
            data-slot="alert-dialog-action"
            {...props}
        />
    );
}

function AlertDialogCancel({
    ...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
    return (
        <AlertDialogPrimitive.Cancel
            data-slot="alert-dialog-cancel"
            {...props}
        />
    );
}

export {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogOverlay,
    AlertDialogPortal,
    AlertDialogTitle,
    AlertDialogTrigger,
};
