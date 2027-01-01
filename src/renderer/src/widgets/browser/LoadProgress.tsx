import { useEffect, useState } from 'react'
import { Progress } from '@/shared/ui/progress'

/** Долю загрузки движок не сообщает: полоса растёт к 92% и доходит до конца, когда страница готова. */
export function LoadProgress({ loading, label }: { loading: boolean; label: string }) {
  const [value, setValue] = useState(0)
  useEffect(() => {
    if (!loading) {
      setValue((now) => (now ? 100 : 0))
      const done = window.setTimeout(() => setValue(0), 400)
      return () => window.clearTimeout(done)
    }
    setValue(8)
    const step = window.setInterval(() => setValue((now) => now + (92 - now) * 0.08), 200)
    return () => window.clearInterval(step)
  }, [loading])
  return <Progress className="browser-progress" aria-label={label} aria-hidden={!value} data-idle={value ? undefined : ''} value={value} />
}
