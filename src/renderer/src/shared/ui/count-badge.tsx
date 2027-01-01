/** Число в кружке; двузначное растягивает его в капсулу. */
export function CountBadge({ count }: { count: number }) {
  return <span className="inline-grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full bg-secondary px-1 text-[11px] leading-none font-medium text-secondary-foreground tabular-nums">{count}</span>
}
