import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-24 w-full resize-none rounded-[8px] border border-[#d2d2d7] bg-white px-3.5 py-3 text-base tracking-[-0.011em] text-[#1d1d1f] transition-[color,box-shadow,border-color,background-color] duration-150 ease-out outline-none placeholder:text-[#6e6e73] focus-visible:border-[#0071e3] focus-visible:ring-3 focus-visible:ring-[#0071e3]/20 disabled:cursor-not-allowed disabled:bg-[#f5f5f7] disabled:text-[#6e6e73] aria-invalid:border-[#ff3b30] aria-invalid:ring-3 aria-invalid:ring-[#ff3b30]/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
