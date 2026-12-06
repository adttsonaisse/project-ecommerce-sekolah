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
        "h-11 w-full min-w-0 rounded-[10px] border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 transition-[color,box-shadow,border-color,background-color] duration-150 ease-out outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-slate-700 placeholder:text-slate-500 focus-visible:border-[#0059B8] focus-visible:ring-3 focus-visible:ring-[#0059B8]/25 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 aria-invalid:border-[#B91C1C] aria-invalid:ring-3 aria-invalid:ring-[#B91C1C]/20 md:text-sm",
        className
      )}
      {...props}
    />
  )
}

export { Input }
