import { useEffect, useRef, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'
import { flushSync } from 'react-dom'

/** Насколько увести мышь, чтобы нажатие стало перетаскиванием. */
const THRESHOLD = 4
/** Зона у края списка, в которой он сам прокручивается, и шаг за кадр. */
const EDGE = 32
const STEP = 8

/**
 * Перестановка вкладок мышью. Пока вкладку тащат, порядок не меняется: она едет за курсором, соседние
 * расступаются через transform. Новый порядок передаётся в `move` один раз, когда кнопку отпустили.
 * Escape отменяет.
 */
export function useTabDrag(list: RefObject<HTMLDivElement | null>, move: (id: number, targetId: number) => void) {
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  return (event: ReactPointerEvent<HTMLElement>, id: number) => {
    const node = list.current
    const dragged = event.currentTarget
    if (!node || event.button !== 0 || (event.target as Element).closest('.tab-close')) return
    stop.current?.()

    const { pointerId, clientX: startX } = event
    const startScroll = node.scrollLeft
    let x = startX
    let frame = 0
    let slots: { element: HTMLElement; id: number; left: number; width: number }[] = []
    let from = -1
    let to = -1

    const layout = () => {
      const self = slots[from]!
      const first = slots[0]!
      const last = slots[slots.length - 1]!
      // дальше крайних мест вкладка не уезжает
      const wanted = x - startX + node.scrollLeft - startScroll
      const shift = Math.min(last.left + last.width - self.left - self.width, Math.max(first.left - self.left, wanted))
      to = from
      slots.forEach((slot, index) => {
        if (index === from) return
        const middle = slot.left + slot.width / 2
        let offset = 0
        if (index > from && self.left + self.width + shift > middle) {
          offset = -self.width
          to = Math.max(to, index)
        } else if (index < from && self.left + shift < middle) {
          offset = self.width
          to = Math.min(to, index)
        }
        slot.element.style.transform = offset ? `translateX(${offset}px)` : ''
      })
      self.element.style.transform = `translateX(${shift}px)`
    }

    const scroll = () => {
      const box = node.getBoundingClientRect()
      const step = x < box.left + EDGE ? -STEP : x > box.right - EDGE ? STEP : 0
      if (step) {
        node.scrollLeft += step
        layout()
      }
      frame = requestAnimationFrame(scroll)
    }

    const begin = () => {
      const elements = [...node.querySelectorAll<HTMLElement>('.tab:not(.closing)')]
      from = elements.indexOf(dragged)
      if (from < 0 || elements.length < 2) return false
      slots = elements.map((element) => {
        const box = element.getBoundingClientRect()
        return { element, id: Number(element.dataset.id), left: box.left, width: box.width }
      })
      dragged.setPointerCapture(pointerId)
      dragged.classList.add('dragged')
      node.classList.add('dragging')
      frame = requestAnimationFrame(scroll)
      return true
    }

    const finish = (commit: boolean) => {
      stop.current = null
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('blur', onCancel)
      cancelAnimationFrame(frame)
      if (!slots.length) return
      // где вкладки видны сейчас: оттуда они доедут до новых мест
      const seen = slots.map((slot) => slot.element.getBoundingClientRect().left)
      node.classList.remove('dragging')
      dragged.classList.remove('dragged')
      slots.forEach((slot) => (slot.element.style.transform = ''))
      if (commit && to !== from) flushSync(() => move(id, slots[to]!.id))
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      slots.forEach((slot, index) => {
        const offset = seen[index]! - slot.element.getBoundingClientRect().left
        if (offset) slot.element.animate([{ transform: `translateX(${offset}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' })
      })
    }

    const onMove = (next: PointerEvent) => {
      if (next.pointerId !== pointerId) return
      x = next.clientX
      if (!slots.length && (Math.abs(x - startX) < THRESHOLD || !begin())) return
      layout()
    }
    const onUp = () => finish(true)
    const onCancel = () => finish(false)
    const onKey = (key: KeyboardEvent) => {
      if (key.key !== 'Escape') return
      key.stopPropagation()
      finish(false)
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('blur', onCancel)
    stop.current = onCancel
  }
}
