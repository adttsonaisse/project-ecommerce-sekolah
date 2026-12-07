import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex min-h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.04em] uppercase whitespace-nowrap transition-[color,background-color,border-color] duration-150 ease-out focus-visible:border-[#0071e3] focus-visible:ring-2 focus-visible:ring-[#0071e3]/30 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 aria-invalid:border-[#ff3b30] aria-invalid:ring-[#ff3b30]/20 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-[#0071e3]/10 text-[#0066cc] [a]:hover:bg-[#0071e3]/16",
        secondary:
          "bg-[#e8e8ed] text-[#1d1d1f] [a]:hover:bg-[#dcdce3]",
        destructive:
          "bg-[#ff3b30]/12 text-[#c92a22] focus-visible:ring-[#ff3b30]/20 [a]:hover:bg-[#ff3b30]/20",
        warning:
          "bg-[#ff9500]/15 text-[#9a5500]",
        success:
          "bg-[#34c759]/15 text-[#1b7432]",
        outline:
          "border-[#d2d2d7] bg-white text-[#1d1d1f] [a]:hover:bg-[#f5f5f7]",
        ghost:
          "text-[#1d1d1f] hover:bg-[#f5f5f7]",
        link: "text-[#0066cc] underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
