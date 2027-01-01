import { useEffect, useState, type RefObject } from 'react'

/** Что должно быть видно поверх страницы: пока оно открыто, вместо страницы стоит её снимок. */
const COVERS = '[role="dialog"], [role="menu"], [role="listbox"]'

/**
 * Страница живёт поверх окна и не подчиняется раскладке DOM, поэтому каждый кадр сверяет с областью
 * под неё. Отправляется только изменение.
 */
export function useViewBounds(tab: number, area: RefObject<HTMLElement | null>, shown: boolean): string {
  const [shot, setShot] = useState('')
  useEffect(() => {
    if (!shown) return
    let frame = 0
    let sent = ''
    let resizing = false
    let freezing = false
    let alive = true
    let clear = 0
    const send = (next: string, bounds: Parameters<typeof window.appApi.browserShow>[1]) => {
      if (next === sent) return
      sent = next
      void window.appApi.browserShow(tab, bounds)
    }
    // сначала снимок отрисовывается, и только потом настоящая страница прячется: без мигания
    const freeze = async () => {
      freezing = true
      try {
        const url = await window.appApi.browserCapture(tab)
        if (url && alive) {
          const image = new Image()
          image.src = url
          await image.decode()
          if (alive) setShot(url)
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        }
      } catch (error) {
        console.warn(error)
        // без снимка страница просто прячется
      }
      if (alive && document.querySelector(COVERS)) send('null', null)
      freezing = false
    }
    // пока тянут границу панели, страница забирала бы мышь себе
    const down = (event: PointerEvent) => {
      resizing = event.target instanceof Element && Boolean(event.target.closest('.resizer'))
    }
    const up = () => {
      resizing = false
    }
    const tick = () => {
      frame = requestAnimationFrame(tick)
      const node = area.current
      if (!node) return
      const box = node.getBoundingClientRect()
      const panel = document.querySelector('.right-panel:not(.closed)')?.getBoundingClientRect()
      const width = panel ? Math.min(box.width, panel.left - box.left) : box.width
      const hidden = resizing || width < 1 || box.height < 1
      if (!hidden && document.querySelector(COVERS)) {
        window.clearTimeout(clear)
        clear = 0
        if (!freezing && sent !== 'null') void freeze()
        return
      }
      // радиус решает CSS области, страница его повторяет
      const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0
      // страница ложится внутрь рамки: скруглённый контур остаётся виден вокруг неё
      const edge = node.clientLeft
      const bounds = hidden ? null : { x: box.left + edge, y: box.top + edge, width: Math.max(0, width - edge * 2), height: Math.max(0, box.height - edge * 2), radius: Math.max(0, radius - edge) }
      const next = JSON.stringify(bounds)
      if (next === sent) return
      // снимок убирается чуть позже, чем возвращается страница
      if (sent === 'null' && bounds) clear = window.setTimeout(() => setShot(''), 120)
      send(next, bounds)
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('pointerup', up, true)
    tick()
    return () => {
      alive = false
      window.clearTimeout(clear)
      setShot('')
      cancelAnimationFrame(frame)
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('pointerup', up, true)
      void window.appApi.browserShow(tab, null)
    }
  }, [tab, area, shown])
  return shot
}
