import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-24 w-full resize-none rounded-[10px] border border-slate-300 bg-white px-3.5 py-3 text-base text-slate-900 transition-[color,box-shadow,border-color,background-color] duration-150 ease-out outline-none placeholder:text-slate-500 focus-visible:border-[#0059B8] focus-visible:ring-3 focus-visible:ring-[#0059B8]/25 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 aria-invalid:border-[#B91C1C] aria-invalid:ring-3 aria-invalid:ring-[#B91C1C]/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
