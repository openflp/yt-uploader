import * as React from "react"
import { cn } from "cn"

/** Заглушка на месте данных, которые ещё грузятся (по образцу shadcn/ui). Размер задаётся классами. */
function Skeleton({ className, ...props }: React.ComponentProps<"span">) {
  return <span aria-hidden="true" data-slot="skeleton" className={cn("block animate-pulse rounded-md bg-[var(--fill-2)] motion-reduce:animate-none", className)} {...props} />
}

export { Skeleton }
