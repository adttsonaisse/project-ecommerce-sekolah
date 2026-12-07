import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-[8px] border border-transparent bg-clip-padding text-sm font-medium tracking-[-0.014em] whitespace-nowrap transition-[background-color,border-color,color,box-shadow,opacity,transform] duration-150 ease-out outline-none select-none focus-visible:border-[#0071e3] focus-visible:ring-2 focus-visible:ring-[#0071e3]/35 active:not-aria-[haspopup]:scale-[0.99] disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-[#ff3b30] aria-invalid:ring-2 aria-invalid:ring-[#ff3b30]/25 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 motion-reduce:transition-none motion-reduce:transform-none",
  {
    variants: {
      variant: {
        default: "bg-[#0071e3] text-white hover:opacity-88 active:opacity-80",
        outline:
          "border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f5f5f7] hover:text-[#1d1d1f] aria-expanded:bg-[#f5f5f7]",
        secondary:
          "bg-[#1d1d1f] text-white hover:opacity-88 active:opacity-80 aria-expanded:bg-[#1d1d1f]",
        subtle:
          "bg-[#f5f5f7] text-[#1d1d1f] hover:bg-[#e8e8ed] aria-expanded:bg-[#e8e8ed]",
        pill:
          "rounded-[980px] border-[#0071e3] bg-transparent text-[#0071e3] hover:bg-[#0071e3] hover:text-white",
        ghost:
          "text-[#1d1d1f] hover:bg-[#f5f5f7] aria-expanded:bg-[#f5f5f7]",
        destructive:
          "bg-[#ff3b30] text-white hover:opacity-88 focus-visible:border-[#ff3b30] focus-visible:ring-[#ff3b30]/25",
        link: "text-[#0066cc] underline-offset-4 hover:underline",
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
