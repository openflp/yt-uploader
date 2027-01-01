import * as React from "react"
import { cn } from "cn"
import { Progress as ProgressPrimitive } from "radix-ui"

/** value от 0 до 100. */
function Progress({ className, value, ...props }: React.ComponentProps<typeof ProgressPrimitive.Root>) {
  return (
    <ProgressPrimitive.Root data-slot="progress" value={value} className={cn("relative h-1 w-full overflow-hidden rounded-full bg-[var(--fill-2)]", className)} {...props}>
      <ProgressPrimitive.Indicator data-slot="progress-indicator" className="size-full bg-primary transition-transform motion-reduce:transition-none" style={{ transform: `translateX(-${100 - (value || 0)}%)` }} />
    </ProgressPrimitive.Root>
  )
}

export { Progress }
