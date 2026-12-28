import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react'
import { flushSync } from 'react-dom'
import { virtualRange } from '@/shared/ui/scroll-metrics'

export const ROW = 44
export const HEAD = 32
const OVERSCAN = 16

/** Виртуальный список палитры: окно строк, позиции секций и прокрутка к активной строке. */
export function useVirtualList({ open, q, tab, total, filesTop, cmdsTop, fileBlock, cmdBlock, fileCount, cmdCount, filesLead, activeIndex, setCursor }: {
  open: boolean; q: string; tab: string; total: number; filesTop: number; cmdsTop: number; fileBlock: number; cmdBlock: number
  fileCount: number; cmdCount: number; filesLead: boolean; activeIndex: number; setCursor: Dispatch<SetStateAction<number>>
}) {
  const [span, setSpan] = useState({ start: 0, end: 24 })
  const spanRef = useRef(span)
  spanRef.current = span
  const held = useRef<RefObject<HTMLDivElement | null> | null>(null)
  // Содержимое диалога монтируется через Portal уже ПОСЛЕ layout-эффектов родителя, поэтому
  // слушатель scroll нельзя вешать по held.current.current в эффекте [open]: там ещё null.
  // Узел приходит через ref-колбэк, эффект подписки зависит от него.
  const [listEl, setListEl] = useState<HTMLDivElement | null>(null)
  const bindList = useCallback((node: HTMLDivElement | null) => {
    const ref = held.current
    if (ref) (ref as { current: HTMLDivElement | null }).current = node
    setListEl(node)
  }, [])
  const revealRef = useRef(false)
  const sheetRef = useRef<CSSStyleSheet | null>(null)
  const cssRef = useRef('')
  const geomRef = useRef({ filesTop: 0, fileCount: 0, view: 360 })

  geomRef.current.filesTop = filesTop
  geomRef.current.fileCount = fileCount

  const paint = (rowsY: number, scrollTop: number) => {
    // у заголовка нет фона (иначе на стекле видна полоса), поэтому строки обрезаются по его нижнему краю
    const filesCut = Math.max(0, scrollTop - filesTop - rowsY)
    const cmdsCut = Math.max(0, scrollTop - cmdsTop)
    const css = [
      `.command-glass .cmd-virtual{height:${total}px}`,
      // секции ставятся через top, а не transform: sticky считает положение по раскладке
      `.command-glass .cmd-vsec-files{top:${filesTop}px;height:${fileBlock}px}`,
      `.command-glass .cmd-vrows{transform:translateY(${rowsY}px);clip-path:inset(${filesCut}px 0 0 0)}`,
      `.command-glass .cmd-vcmds{clip-path:inset(${cmdsCut}px 0 0 0)}`,
      `.command-glass .cmd-vsec-cmds{top:${cmdsTop}px;height:${cmdBlock}px}`
    ].join('')
    if (css === cssRef.current) return
    cssRef.current = css
    if (!sheetRef.current) {
      const sheet = new CSSStyleSheet()
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet]
      sheetRef.current = sheet
    }
    sheetRef.current.replaceSync(css)
  }

  const syncWindow = (flush: boolean) => {
    const el = held.current?.current
    if (!el) return
    const view = el.clientHeight || geomRef.current.view
    geomRef.current.view = view
    const origin = geomRef.current.filesTop + (geomRef.current.fileCount ? HEAD : 0)
    const next = virtualRange(el.scrollTop, view, geomRef.current.fileCount, ROW, OVERSCAN, origin)
    paint(next.start * ROW, el.scrollTop)
    if (spanRef.current.start === next.start && spanRef.current.end === next.end) return
    if (flush) flushSync(() => setSpan(next))
    else setSpan(next)
  }

  const latest = useRef({ syncWindow })
  latest.current = { syncWindow }

  useLayoutEffect(() => {
    latest.current.syncWindow(false)
  }, [total, filesTop, cmdsTop, fileCount, open])

  useLayoutEffect(() => {
    const el = listEl
    if (!el || !open) return
    latest.current.syncWindow(false)
    const onScroll = () => latest.current.syncWindow(true)
    el.addEventListener('scroll', onScroll, { passive: true })
    const observer = new ResizeObserver(() => latest.current.syncWindow(false))
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [open, listEl])

  useLayoutEffect(() => {
    const el = held.current?.current
    if (!el) return
    el.scrollTop = 0
    latest.current.syncWindow(false)
  }, [q, tab])

  const fileCountRef = useRef(fileCount)
  useLayoutEffect(() => {
    const previous = fileCountRef.current
    fileCountRef.current = fileCount
    // Курсор на команде хранится абсолютным индексом. Рост списка файлов не должен переносить его на файл.
    if (!filesLead || fileCount === previous) return
    setCursor((current) => (current > 0 && current >= previous ? current + (fileCount - previous) : current))
  }, [fileCount, filesLead])

  useLayoutEffect(() => {
    // К активной строке едем только после клавиатуры. Наведение мыши тоже меняет activeIndex,
    // но список из-под курсора двигаться не должен.
    if (!revealRef.current) return
    revealRef.current = false
    const el = held.current?.current
    if (!el || activeIndex < 0) return
    const filesFirst = filesLead || cmdCount === 0
    const rowTop = filesFirst
      ? activeIndex < fileCount
        ? filesTop + HEAD + activeIndex * ROW
        : cmdsTop + HEAD + (activeIndex - fileCount) * ROW
      : activeIndex < cmdCount
        ? cmdsTop + HEAD + activeIndex * ROW
        : filesTop + HEAD + (activeIndex - cmdCount) * ROW
    // сверху оставляем место под прилипший заголовок, чтобы он не закрывал строку
    const top = rowTop - HEAD
    const bottom = rowTop + ROW
    const view = geomRef.current.view || el.clientHeight
    if (top < el.scrollTop) el.scrollTop = top
    else if (bottom > el.scrollTop + view) el.scrollTop = bottom - view
  }, [activeIndex])

  useEffect(() => {
    return () => {
      const sheet = sheetRef.current
      if (!sheet) return
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((item) => item !== sheet)
      sheetRef.current = null
    }
  }, [])

  return { span, held, bindList, revealRef, geomRef }
}
