import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-24 w-full resize-none rounded-[16px] border border-transparent bg-canvas px-4 py-3 text-base font-medium text-ink transition-[color,box-shadow,border-color,background-color] duration-150 ease-out outline-none placeholder:text-subtle focus-visible:border-brand focus-visible:bg-white focus-visible:ring-3 focus-visible:ring-brand/20 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-subtle aria-invalid:border-danger aria-invalid:ring-3 aria-invalid:ring-danger/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
