"use client"

import * as React from "react"
import { Dialog as DialogPrimitive } from "radix-ui"

import { cn } from "@/lib/utils"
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
} from "@/components/ui/modal-kit"
import type { ModalVariant } from "@/components/ui/modal-kit"
import { Button } from "@/components/ui/button"

function Dialog({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

function DialogTrigger({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogPortal({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

function DialogClose({
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogOverlay({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
  return (
    <DialogPrimitive.Overlay
      data-slot="dialog-overlay"
      className={cn(
        modalOverlayClass,
        className
      )}
      {...props}
    />
  )
}

function DialogContent({
  className,
  children,
  variant = "modal",
  showCloseButton = variant !== "alert",
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
  showCloseButton?: boolean
  /** "drawer" floats on the right edge from `sm` up; "alert" is a short yes/no question. */
  variant?: ModalVariant
}) {
  const {
    onInteractOutside: userOnInteractOutside,
    onPointerDownOutside: userOnPointerDownOutside,
    onPointerDownCapture: userOnPointerDownCapture,
    onFocusOutside: userOnFocusOutside,
    onEscapeKeyDown: userOnEscapeKeyDown,
    ...rest
  } = props as unknown as {
    onInteractOutside?: (e: Event) => void;
    onPointerDownOutside?: (e: Event) => void;
    onPointerDownCapture?: (e: any) => void;
    onFocusOutside?: (e: Event) => void;
    onEscapeKeyDown?: (e: KeyboardEvent) => void;
  };
  const selectWasOpenRef = React.useRef(false);

  React.useEffect(() => {
    const handlePointerDown = () => {
      if (typeof document !== 'undefined') {
        selectWasOpenRef.current =
          !!document.querySelector('[data-slot="select-content"]');
      }
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () =>
      document.removeEventListener('pointerdown', handlePointerDown, true);
  }, []);

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-variant={variant}
        role={variant === "alert" ? "alertdialog" : undefined}
        className={cn(modalPanelClass(variant), className)}
        onPointerDownCapture={(e: any) => {
          if (typeof document !== 'undefined') {
            const hasSelect = !!document.querySelector(
              '[data-slot="select-content"]',
            );
            // simpan status saat pointer down, sebelum Select unmount
            selectWasOpenRef.current = hasSelect;
          }
          userOnPointerDownCapture?.(e);
        }}
        onInteractOutside={(e) => {
          // Jika Select sedang terbuka (capture di pointerDown) atau masih ada di DOM, jangan tutup Dialog
          if (
            selectWasOpenRef.current ||
            (typeof document !== 'undefined' &&
              document.querySelector('[data-slot="select-content"]'))
          ) {
            e.preventDefault();
            selectWasOpenRef.current = false;
          }
          const target = e.target as HTMLElement;
          if (
            target?.closest?.('[data-slot="select-content"]') ||
            target?.closest?.('[data-radix-popper-content-wrapper]') ||
            target?.closest?.('[data-slot="select-trigger"]')
          ) {
            e.preventDefault();
          }
          userOnInteractOutside?.(e);
        }}
        onPointerDownOutside={(e) => {
          if (
            selectWasOpenRef.current ||
            (typeof document !== 'undefined' &&
              document.querySelector('[data-slot="select-content"]'))
          ) {
            e.preventDefault();
            selectWasOpenRef.current = false;
          }
          const target = e.target as HTMLElement;
          if (target?.closest?.('[data-slot="select-content"]')) {
            e.preventDefault();
          }
          userOnPointerDownOutside?.(e);
        }}
        onFocusOutside={(e: any) => {
          if (
            selectWasOpenRef.current ||
            (typeof document !== 'undefined' &&
              document.querySelector('[data-slot="select-content"]'))
          ) {
            e.preventDefault();
          }
          // @ts-ignore
          userOnFocusOutside?.(e);
        }}
        onEscapeKeyDown={(e: any) => {
          if (
            typeof document !== 'undefined' &&
            document.querySelector('[data-slot="select-content"]')
          ) {
            e.preventDefault();
          }
          // @ts-ignore
          userOnEscapeKeyDown?.(e);
        }}
        {...rest}
      >
        {variant !== "alert" && <ModalGrabber />}
        <ModalVariantContext.Provider value={variant}>
          {children}
        </ModalVariantContext.Provider>
        {showCloseButton && (
          <DialogPrimitive.Close data-slot="dialog-close" asChild>
            <ModalCloseButton
              className={variant === "alert" ? "top-6 right-6 sm:top-6 sm:right-6" : undefined}
            />
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-0.5 pr-11", className)}
      {...props}
    />
  )
}

function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  showCloseButton?: boolean
}) {
  const variant = useModalVariant()

  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        variant === "alert" ? alertActionsClass : modalActionsClass,
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close asChild>
          <Button variant="outline">Tutup</Button>
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

function DialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  const variant = useModalVariant()

  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn(
        variant === "alert" ? alertTitleClass : modalTitleClass,
        className
      )}
      {...props}
    />
  )
}

function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  const variant = useModalVariant()

  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(
        variant === "alert" ? alertDescriptionClass : modalDescriptionClass,
        "*:[a]:underline *:[a]:underline-offset-3 *:[a]:hover:text-ink",
        className
      )}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
