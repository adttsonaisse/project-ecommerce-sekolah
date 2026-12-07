import * as React from "react"

import { cn } from "@/lib/utils"

type InputProps = React.ComponentProps<"input"> & {
  /** Non-standard iOS Safari attribute (webkit autofill hint). */
  passwordrules?: string;
};

function Input({ className, type, ...props }: InputProps) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-[8px] border border-[#d2d2d7] bg-white px-3.5 py-2 text-base tracking-[-0.011em] text-[#1d1d1f] transition-[color,box-shadow,border-color,background-color] duration-150 ease-out outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-[#1d1d1f] placeholder:text-[#6e6e73] focus-visible:border-[#0071e3] focus-visible:ring-3 focus-visible:ring-[#0071e3]/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-[#f5f5f7] disabled:text-[#6e6e73] aria-invalid:border-[#ff3b30] aria-invalid:ring-3 aria-invalid:ring-[#ff3b30]/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
