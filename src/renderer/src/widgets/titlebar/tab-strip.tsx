import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useBrowser } from '@/features/browser'
import { useDrafts } from '@/features/drafts'
import { dropBulk, isDirty, useBulk, useEdits } from '@/features/edit'
import { useTabs, type TabKind } from '@/features/tabs'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { FadeText } from '@/shared/ui/fade-text'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { BulkIcon, CheckIcon, ChevronDownIcon, CloseIcon, ImportIcon, PlaylistIcon, PlusIcon, VideoIcon, BrowserIcon } from '@/shared/ui/icons'
import { useTabDrag } from './use-tab-drag'

const ICONS: Record<TabKind, typeof PlusIcon> = { new: PlusIcon, upload: ImportIcon, video: VideoIcon, playlist: PlaylistIcon, bulk: BulkIcon, browser: BrowserIcon }

export function TabStrip({ sidebarOpen }: { sidebarOpen: boolean }) {
  const { pack } = useI18n()
  const { tabs, activeId, open, close, select, move } = useTabs()
  const drafts = useDrafts((state) => state.drafts)
  const edits = useEdits((state) => state.edits)
  const bulks = useBulk((state) => state.tabs)
  const pages = useBrowser((state) => state.pages)
  const [asking, setAsking] = useState<number | null>(null)
  // вкладка называется так же, как её папка в sidebar
  const nameOf = (tab: { id: number; kind: TabKind }) => {
    if (tab.kind === 'new') return pack.tabNewTitle
    if (tab.kind === 'bulk') return pack.bulkTitle
    if (tab.kind === 'browser') return pages[tab.id]?.title || pack.browserTitle
    const edit = edits[tab.id]
    if (edit) return edit.form?.title || edit.title || pack.playlistNew
    const draft = drafts[tab.id]
    return draft?.files.length ? `${pack.uploadBatch} ${draft.n}` : pack.uploadTitle
  }
  const list = useRef<HTMLDivElement>(null)
  const startDrag = useTabDrag(list, move)
  const forget = (id: number) => {
    close(id)
    useDrafts.getState().drop(id)
    useEdits.getState().drop(id)
    dropBulk(id)
  }

  const requestClose = (id: number, confirmed = false) => {
    if (tabs.length < 2) return
    if (!confirmed && (drafts[id]?.files.length || isDirty(edits[id]) || bulks[id]?.running)) return setAsking(id)
    forget(id)
  }

  // сочетание клавиш закрывает так же, как крестик: с тем же вопросом про несохранённое
  useEffect(() => {
    const onClose = () => requestClose(useTabs.getState().activeId)
    window.addEventListener('yt-close-tab', onClose)
    return () => window.removeEventListener('yt-close-tab', onClose)
  })

  // колесо листает вкладки, края затухают там, где есть скрытые
  useEffect(() => {
    const node = list.current
    if (!node) return
    const update = () => {
      const hidden = node.scrollWidth - node.clientWidth
      node.toggleAttribute('data-more-start', node.scrollLeft > 1)
      node.toggleAttribute('data-more-end', node.scrollLeft < hidden - 1)
    }
    const onWheel = (event: WheelEvent) => {
      // Ctrl + колесо — это масштаб, его не перехватываем
      if (event.ctrlKey || node.scrollWidth <= node.clientWidth) return
      const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      event.preventDefault()
      node.scrollLeft += event.deltaMode === 1 ? delta * 16 : delta
    }
    update()
    node.addEventListener('scroll', update, { passive: true })
    node.addEventListener('wheel', onWheel, { passive: false })
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => {
      node.removeEventListener('scroll', update)
      node.removeEventListener('wheel', onWheel)
      observer.disconnect()
    }
  }, [tabs.length])

  // вкладок больше, чем помещается: активная всегда на виду, и после изменения ширины окна тоже
  useEffect(() => {
    const node = list.current
    if (!node) return
    const tab = node.querySelector('.tab.active')
    const reveal = () => tab?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(node)
    // ширина активной вкладки меняется вместе с соседями: прокрутка идёт за ней
    if (tab) observer.observe(tab)
    return () => observer.disconnect()
  }, [activeId, tabs.length])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, id: number) => {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (step) {
      event.preventDefault()
      const index = tabs.findIndex((tab) => tab.id === id)
      const next = (index + step + tabs.length) % tabs.length
      select(tabs[next]!.id)
      event.currentTarget.closest('[role="tablist"]')?.querySelectorAll<HTMLElement>('.tab [role="tab"]')[next]?.focus()
    } else if (event.key === 'Delete') {
      event.preventDefault()
      requestClose(id)
    }
  }

  return (
    <div className={sidebarOpen ? 'tab-strip' : 'tab-strip sidebar-closed'}>
      {/* кнопка списка всегда стоит перед вкладками: появляясь по нехватке места, она сдвигала бы их */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="icon-btn tab-more" aria-label={pack.tabList}>
            <ChevronDownIcon />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="tab-menu" align="start">
          {tabs.map((tab) => {
            const Icon = ICONS[tab.kind]
            return (
              <DropdownMenuItem
                key={tab.id}
                aria-current={tab.id === activeId ? 'page' : undefined}
                onSelect={() => select(tab.id)}
                onKeyDown={(event) => {
                  if (event.key !== 'Delete') return
                  event.preventDefault()
                  requestClose(tab.id)
                }}
              >
                <span className="tab-menu-mark">{tab.id === activeId ? <CheckIcon /> : null}</span>
                {tab.kind === 'browser' && pages[tab.id]?.icon ? <img className="size-4 shrink-0 rounded-sm" src={pages[tab.id]!.icon} alt="" /> : <Icon />}
                <span className="tab-menu-name">{nameOf(tab)}</span>
                {/* крестик внутри пункта: щелчок по нему не должен выбирать вкладку и закрывать меню */}
                <span
                  className="tab-close"
                  title={pack.tabClose}
                  onPointerUp={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation()
                    requestClose(tab.id)
                  }}
                >
                  <CloseIcon />
                </span>
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <div ref={list} className="tab-list" role="tablist" aria-label={pack.tabs}>
        {tabs.map((tab) => {
          const Icon = ICONS[tab.kind]
          return (
            <div
              key={tab.id}
              className={tab.id === activeId ? 'tab active' : 'tab'}
              // в узкой вкладке остаётся одна иконка: название подсказывает title
              title={nameOf(tab)}
              data-id={tab.id}
              // нажатие сразу выбирает вкладку, а если увести мышь, начинается перетаскивание
              onPointerDown={(event) => {
                if (event.button === 0 && !(event.target as Element).closest('.tab-close')) select(tab.id)
                startDrag(event, tab.id)
              }}
              // средняя кнопка закрывает вкладку; preventDefault отключает автопрокрутку
              onMouseDown={(event) => event.button === 1 && event.preventDefault()}
              onAuxClick={(event) => event.button === 1 && requestClose(tab.id)}
            >
              <button
                type="button"
                role="tab"
                className="tab-name"
                aria-selected={tab.id === activeId}
                tabIndex={tab.id === activeId ? 0 : -1}
                onClick={() => select(tab.id)}
                onKeyDown={(event) => onKeyDown(event, tab.id)}
              >
                {tab.kind === 'browser' && pages[tab.id]?.icon ? <img className="size-4 shrink-0 rounded-sm" src={pages[tab.id]!.icon} alt="" /> : <Icon />}
                <FadeText>{nameOf(tab)}</FadeText>
              </button>
              {tabs.length > 1 ? (
                <button type="button" className="tab-close" aria-label={pack.tabClose} onClick={() => requestClose(tab.id)}>
                  <CloseIcon />
                </button>
              ) : null}
            </div>
          )
        })}
      </div>
      <button type="button" className="icon-btn tab-new" aria-label={pack.tabNew} onClick={() => open('new')}>
        <PlusIcon />
      </button>
      <Dialog open={asking !== null} onOpenChange={(open) => !open && setAsking(null)}>
        <DialogContent className="ask-dialog" size="sm" closeLabel={pack.close} data-no-track-nav="">
          <DialogHeader>
            <DialogTitle>{pack.uploadCloseTitle}</DialogTitle>
            <DialogDescription>{asking !== null && bulks[asking]?.running ? pack.bulkLeaveText : asking !== null && isDirty(edits[asking]) ? pack.editUnsavedText : pack.uploadCloseText}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(null)}>{pack.authCancel}</Button>
            <Button onClick={() => { if (asking !== null) requestClose(asking, true); setAsking(null) }}>{pack.tabClose}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
