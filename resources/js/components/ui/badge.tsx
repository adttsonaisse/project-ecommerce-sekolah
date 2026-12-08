import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { Slot } from "radix-ui"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex min-h-6 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-full border border-transparent px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap transition-[color,background-color,border-color] duration-150 ease-out focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/30 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 aria-invalid:border-danger aria-invalid:ring-danger/20 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "bg-brand/10 text-brand-strong [a]:hover:bg-brand/16",
        secondary:
          "bg-line text-ink [a]:hover:bg-[#CBD5E1]",
        destructive:
          "bg-danger/12 text-[#B91C1C] focus-visible:ring-danger/20 [a]:hover:bg-danger/20",
        warning:
          "bg-[#D97706]/15 text-[#92400E]",
        success:
          "bg-[#16A34A]/15 text-[#15803D]",
        outline:
          "border-line bg-white text-ink [a]:hover:bg-canvas",
        ghost:
          "text-ink hover:bg-canvas",
        link: "text-brand-strong underline-offset-4 hover:underline",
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
