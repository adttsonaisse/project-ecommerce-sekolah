import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex min-h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-[6px] border border-transparent px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap transition-[color,background-color,border-color] duration-150 ease-out focus-visible:border-[#0059B8] focus-visible:ring-[3px] focus-visible:ring-[#0059B8]/25 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 aria-invalid:border-[#B91C1C] aria-invalid:ring-[#B91C1C]/20 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-[#EDF4FC] text-[#004999] ring-1 ring-[#C7DEF9] [a]:hover:bg-[#D9E8FB]",
        secondary:
          "bg-slate-100 text-slate-700 ring-1 ring-slate-200/80 [a]:hover:bg-slate-200",
        destructive:
          "bg-[#FEE2E2] text-[#991B1B] ring-1 ring-[#FECACA] focus-visible:ring-[#B91C1C]/20 [a]:hover:bg-red-200/70",
        warning:
          "bg-[#FEF3C7] text-[#92400E] ring-1 ring-[#FDE68A]",
        success:
          "bg-[#DCFCE7] text-[#166534] ring-1 ring-[#BBF7D0]",
        outline:
          "border-slate-300 bg-white text-slate-700 [a]:hover:bg-slate-50 [a]:hover:text-slate-950",
        ghost:
          "hover:bg-slate-100 hover:text-slate-800",
        link: "text-[#004999] underline-offset-4 hover:underline",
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
