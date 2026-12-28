import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useTabs, type TabKind } from '@/features/tabs'
import { useI18n } from '@/shared/i18n'
import { FadeText } from '@/shared/ui/fade-text'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { CheckIcon, ChevronDownIcon, CloseIcon, PlusIcon } from '@/shared/ui/icons'

/** Ширина кнопки списка вместе с отступом: на столько список станет шире, если кнопку убрать. */
const LIST_BUTTON_SPACE = 27

export function TabStrip({ sidebarOpen }: { sidebarOpen: boolean }) {
  const { pack } = useI18n()
  const { tabs, activeId, open, close, select } = useTabs()
  const names: Record<TabKind, string> = { home: pack.tabHome }
  const list = useRef<HTMLDivElement>(null)
  const [overflow, setOverflow] = useState(false)

  // колесо листает вкладки, края затухают там, где есть скрытые, а при нехватке места появляется кнопка списка
  useEffect(() => {
    const node = list.current
    if (!node) return
    const update = () => {
      const hidden = node.scrollWidth - node.clientWidth
      node.toggleAttribute('data-more-start', node.scrollLeft > 1)
      node.toggleAttribute('data-more-end', node.scrollLeft < hidden - 1)
      // пока кнопка показана, учитываем занятое ею место, иначе она мигала бы на границе
      setOverflow((shown) => hidden > (shown ? LIST_BUTTON_SPACE : 1))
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
    const reveal = () => node.querySelector('.tab.active')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    reveal()
    const observer = new ResizeObserver(reveal)
    observer.observe(node)
    return () => observer.disconnect()
  }, [activeId, tabs.length])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, index: number) => {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (step) {
      event.preventDefault()
      const next = (index + step + tabs.length) % tabs.length
      select(tabs[next]!.id)
      event.currentTarget.closest('[role="tablist"]')?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus()
    } else if (event.key === 'Delete') {
      event.preventDefault()
      close(tabs[index]!.id)
    }
  }

  return (
    <div className={sidebarOpen ? 'tab-strip' : 'tab-strip sidebar-closed'}>
      <div ref={list} className="tab-list" role="tablist" aria-label={pack.tabs}>
        {tabs.map((tab, index) => (
          <div
            key={tab.id}
            className={tab.id === activeId ? 'tab active' : 'tab'}
            // средняя кнопка закрывает вкладку; preventDefault отключает автопрокрутку
            onMouseDown={(event) => event.button === 1 && event.preventDefault()}
            onAuxClick={(event) => event.button === 1 && close(tab.id)}
          >
            <button
              type="button"
              role="tab"
              className="tab-name"
              aria-selected={tab.id === activeId}
              tabIndex={tab.id === activeId ? 0 : -1}
              onClick={() => select(tab.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
            >
              <FadeText>{names[tab.kind]}</FadeText>
            </button>
            {tabs.length > 1 ? (
              <button type="button" className="tab-close" aria-label={pack.tabClose} onClick={() => close(tab.id)}>
                <CloseIcon />
              </button>
            ) : null}
          </div>
        ))}
      </div>
      <button type="button" className="icon-btn tab-new" aria-label={pack.tabNew} onClick={() => open('home')}>
        <PlusIcon />
      </button>
      {overflow ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className="icon-btn tab-more" aria-label={pack.tabList}>
              <ChevronDownIcon />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="tab-menu" align="end">
            {tabs.map((tab) => (
              <DropdownMenuItem
                key={tab.id}
                aria-current={tab.id === activeId ? 'page' : undefined}
                onSelect={() => select(tab.id)}
                onKeyDown={(event) => {
                  if (event.key !== 'Delete') return
                  event.preventDefault()
                  close(tab.id)
                }}
              >
                <span className="tab-menu-mark">{tab.id === activeId ? <CheckIcon /> : null}</span>
                <span className="tab-menu-name">{names[tab.kind]}</span>
                {/* крестик внутри пункта: щелчок по нему не должен выбирать вкладку и закрывать меню */}
                <span
                  className="tab-close"
                  title={pack.tabClose}
                  onPointerUp={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation()
                    close(tab.id)
                  }}
                >
                  <CloseIcon />
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  )
}
