import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-full border border-transparent bg-clip-padding text-sm font-bold whitespace-nowrap transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-150 ease-out outline-none select-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/35 active:not-aria-[haspopup]:scale-[0.99] disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-danger aria-invalid:ring-2 aria-invalid:ring-danger/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 motion-reduce:transition-none motion-reduce:transform-none",
  {
    variants: {
      variant: {
        default: "bg-brand text-white hover:bg-brand-strong active:bg-brand-strong",
        outline:
          "border-line bg-white text-ink hover:bg-canvas hover:text-ink aria-expanded:bg-canvas",
        secondary:
          "bg-ink text-white hover:opacity-88 active:opacity-80 aria-expanded:bg-ink",
        subtle:
          "bg-canvas text-ink hover:bg-line aria-expanded:bg-line",
        pill:
          "border-brand bg-transparent text-brand hover:bg-brand hover:text-white",
        ghost:
          "text-ink hover:bg-canvas aria-expanded:bg-canvas",
        destructive:
          "bg-[#B91C1C] text-white hover:bg-[#991B1B] focus-visible:border-[#B91C1C] focus-visible:ring-[#B91C1C]/25",
        link: "text-brand-strong underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-11 gap-2 px-4 sm:px-5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        xs: "min-h-8 gap-1 px-2.5 text-xs has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "min-h-11 gap-1.5 px-3.5 sm:min-h-9 sm:h-9 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        lg: "h-12 gap-2 px-5 has-data-[icon=inline-end]:pr-4 has-data-[icon=inline-start]:pl-4",
        icon: "size-11",
        "icon-xs": "size-9 sm:size-7 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "size-11 sm:size-9",
        "icon-lg": "size-12",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

const Button = React.forwardRef<
    HTMLButtonElement,
    React.ComponentProps<'button'> &
        VariantProps<typeof buttonVariants> & { asChild?: boolean }
>(function Button(
    { className, variant = 'default', size = 'default', asChild = false, ...props },
    ref,
) {
    const Comp = asChild ? Slot.Root : 'button';

    return (
        <Comp
            ref={ref as never}
            data-slot="button"
            data-variant={variant}
            data-size={size}
            className={cn(buttonVariants({ variant, size, className }))}
            {...props}
        />
    );
});

Button.displayName = 'Button';

export { Button, buttonVariants }
