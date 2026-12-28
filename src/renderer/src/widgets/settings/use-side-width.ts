import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { SIDE_MAX, SIDE_MIN } from './settings-model'

/** Ширина списка разделов: мышь, клавиатура и CSS-переменная. */
export function useSideWidth() {
  const widthRef = useRef(220)
  const [side, setSide] = useState(220)
  const sheetRef = useRef<CSSStyleSheet | null>(null)

  useEffect(() => {
    return () => {
      const sheet = sheetRef.current
      if (!sheet) return
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((item) => item !== sheet)
      sheetRef.current = null
    }
  }, [])

  const paint = (width: number) => {
    if (!sheetRef.current) {
      const sheet = new CSSStyleSheet()
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      sheetRef.current = sheet
    }
    sheetRef.current.replaceSync(`.settings-window{--settings-side:${width}px}`)
  }

  const applySide = (raw: number) => {
    const width = Math.max(SIDE_MIN, Math.min(SIDE_MAX, raw))
    widthRef.current = width
    setSide(width)
    paint(width)
  }

  const onResizeKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 48 : 16
    let next: number
    if (event.key === 'ArrowLeft') next = widthRef.current - step
    else if (event.key === 'ArrowRight') next = widthRef.current + step
    else if (event.key === 'Home') next = SIDE_MIN
    else if (event.key === 'End') next = SIDE_MAX
    else return
    event.preventDefault()
    event.stopPropagation()
    applySide(next)
  }

  const onResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    const startX = event.clientX
    const start = widthRef.current
    event.currentTarget.setPointerCapture(event.pointerId)
    const move = (next: PointerEvent) => applySide(start + next.clientX - startX)
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  return { side, onResize, onResizeKey }
}
