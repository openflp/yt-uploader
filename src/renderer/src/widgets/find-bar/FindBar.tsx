import { useEffect, useRef, useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { ChevronDownIcon, ChevronUpIcon, CloseIcon } from '@/shared/ui/icons'
import { Input } from '@/shared/ui/input'
import { clearMarks, findMatches, mark, reveal, type Match } from './search'
import './find-bar.css'

/** В диалогах, палитре и настройках есть своя строка поиска: там Ctrl+F наш поиск не открывает. */
const DIALOGS = '[role="dialog"]:not([data-state="closed"]), [role="alertdialog"], .settings-window[data-state="open"]'
// Совпадает с --dur-2: столько длится исчезновение.
const FADE_MS = 180
const PAGE = '.editor > div:not([hidden])'

export function FindBar({ pageId }: { pageId: number }) {
  const { pack } = useI18n()
  const [state, setState] = useState<'hidden' | 'open' | 'closing'>('hidden')
  const open = state === 'open'
  const close = () => setState('closing')
  const [query, setQuery] = useState('')
  const [found, setFound] = useState({ total: 0, current: 0 })
  const input = useRef<HTMLInputElement>(null)
  const matches = useRef<Match[]>([])
  const current = useRef(0)

  const show = (index: number, scroll: boolean) => {
    const total = matches.current.length
    current.current = total ? (index + total) % total : 0
    mark(matches.current, current.current)
    if (scroll && total) reveal(matches.current[current.current]!)
    setFound((old) => (old.total === total && old.current === current.current ? old : { total, current: current.current }))
  }

  // повторное открытие во время исчезновения: поле уже смонтировано, autoFocus не сработает
  useEffect(() => {
    if (open) input.current?.select()
  }, [open])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // по физической клавише: работает и в русской раскладке
      // Esc закрывает, где бы ни был фокус; открытый диалог забирает Esc себе
      if (event.key === 'Escape' && !document.querySelector(DIALOGS)) setState((s) => (s === 'open' ? 'closing' : s))
      if (event.code !== 'KeyF' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return
      if (document.querySelector(DIALOGS)) return
      event.preventDefault()
      setState('open')
      input.current?.select()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // по таймеру, а не по animationend: окошко уберётся, даже если анимация не сыграла
  useEffect(() => {
    if (state !== 'closing') return
    const timer = window.setTimeout(() => setState('hidden'), FADE_MS)
    return () => window.clearTimeout(timer)
  }, [state])

  useEffect(() => {
    const page = document.querySelector(PAGE)
    if (!open || !page) return
    const search = (index: number, scroll: boolean) => {
      matches.current = findMatches(page, query)
      show(index, scroll)
    }
    search(0, true)
    // страница меняется (другой файл, набор текста): пересчитываем без прокрутки
    let frame = 0
    const refresh = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => search(current.current, false))
    }
    const observer = new MutationObserver(refresh)
    observer.observe(page, { subtree: true, childList: true, characterData: true })
    page.addEventListener('input', refresh)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      page.removeEventListener('input', refresh)
      clearMarks()
    }
  }, [open, query, pageId])

  if (state === 'hidden') return null
  const step = (by: number) => show(current.current + by, true)

  return (
    <div className="find-bar" role="search" data-state={state} inert={!open}>
      <Input
        ref={input}
        autoFocus
        variant="bare"
        aria-label={pack.findPlaceholder}
        placeholder={pack.findPlaceholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') { e.preventDefault(); step(e.shiftKey ? -1 : 1) }
        }}
      />
      <small role="status">{query ? `${found.total ? found.current + 1 : 0}/${found.total}` : ''}</small>
      <Button variant="ghost" size="icon-sm" aria-label={pack.findPrev} disabled={!found.total} onClick={() => step(-1)}><ChevronUpIcon /></Button>
      <Button variant="ghost" size="icon-sm" aria-label={pack.findNext} disabled={!found.total} onClick={() => step(1)}><ChevronDownIcon /></Button>
      <Button variant="ghost" size="icon-sm" aria-label={pack.close} onClick={close}><CloseIcon /></Button>
    </div>
  )
}
