import { useRef, useState } from 'react'

export interface Present<T> { item: T; key: string; leaving: boolean }

/** Держит удалённый элемент в списке, пока не доиграет анимация ухода (после неё вызывается done). */
export function usePresence<T>(items: T[], keyOf: (item: T) => string) {
  const shown = useRef<Present<T>[]>([])
  const gone = useRef(new Set<string>())
  const [, redraw] = useState(0)

  const next: Present<T>[] = items.map((item) => ({ item, key: keyOf(item), leaving: false }))
  const keys = new Set(next.map((p) => p.key))
  for (const key of keys) gone.current.delete(key)
  // без анимации animationend не придёт: тогда убираем сразу
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    shown.current.forEach((old, index) => {
      if (!keys.has(old.key) && !gone.current.has(old.key)) next.splice(index, 0, { ...old, leaving: true })
    })
  }
  shown.current = next

  const done = (key: string) => {
    gone.current.add(key)
    redraw((n) => n + 1)
  }
  return [next, done] as const
}
