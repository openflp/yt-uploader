import * as React from "react"
import { cn } from "cn"

/** Многострочное поле (по образцу shadcn/ui). bare: внешний вид задаёт обёртка .fld. */
function Textarea({ className, variant, ...props }: React.ComponentProps<"textarea"> & { variant?: "bare" }) {
  return (
    <textarea
      data-slot="textarea"
      className={variant === "bare" ? className : cn("min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50", className)}
      {...props}
    />
  )
}

export { Textarea }
