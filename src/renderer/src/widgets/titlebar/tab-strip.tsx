import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { neighborOf, useTabs, type TabKind } from '@/features/tabs'
import { useI18n } from '@/shared/i18n'
import { FadeText } from '@/shared/ui/fade-text'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { CheckIcon, ChevronDownIcon, CloseIcon, ImportIcon, PlusIcon } from '@/shared/ui/icons'
import { useTabDrag } from './use-tab-drag'

const ICONS: Record<TabKind, typeof PlusIcon> = { new: PlusIcon, upload: ImportIcon }

export function TabStrip({ sidebarOpen }: { sidebarOpen: boolean }) {
  const { pack } = useI18n()
  const { tabs, activeId, open, close, select, move } = useTabs()
  const names: Record<TabKind, string> = { new: pack.tabNewTitle, upload: pack.uploadTitle }
  const list = useRef<HTMLDivElement>(null)
  const startDrag = useTabDrag(list, move)
  // новые вкладки появляются с анимацией, один раз: иначе при перестановке она проигралась бы заново
  const [settled, setSettled] = useState<ReadonlySet<number>>(() => new Set(tabs.map((tab) => tab.id)))
  // закрываемая вкладка остаётся в списке, пока не доиграет анимацию
  const [closing, setClosing] = useState<ReadonlySet<number>>(new Set())
  const alive = tabs.filter((tab) => !closing.has(tab.id))

  const requestClose = (id: number) => {
    if (closing.has(id) || alive.length < 2) return
    // без анимации animationend ждать незачем
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return close(id)
    // соседняя вкладка становится активной сразу, не дожидаясь конца анимации
    if (id === activeId) select(neighborOf(tabs, id, closing)!.id)
    setClosing((set) => new Set(set).add(id))
  }

  const finishClose = (id: number) => {
    close(id)
    setClosing((set) => new Set([...set].filter((item) => item !== id)))
  }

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
    // ширина вкладок меняется анимацией: после неё скрытые края считаются заново
    node.addEventListener('animationend', update)
    node.addEventListener('wheel', onWheel, { passive: false })
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => {
      node.removeEventListener('scroll', update)
      node.removeEventListener('animationend', update)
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
    // новая вкладка растёт анимацией: прокрутка идёт за ней каждый кадр, а не прыгает в конце
    if (tab) observer.observe(tab)
    return () => observer.disconnect()
  }, [activeId, tabs.length])

  const onKeyDown = (event: KeyboardEvent<HTMLElement>, id: number) => {
    const step = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (step) {
      event.preventDefault()
      const index = alive.findIndex((tab) => tab.id === id)
      const next = (index + step + alive.length) % alive.length
      select(alive[next]!.id)
      event.currentTarget.closest('[role="tablist"]')?.querySelectorAll<HTMLElement>('.tab:not(.closing) [role="tab"]')[next]?.focus()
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
          {alive.map((tab) => {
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
                <Icon />
                <span className="tab-menu-name">{names[tab.kind]}</span>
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
          const leaving = closing.has(tab.id)
          const state = [tab.id === activeId && 'active', !settled.has(tab.id) && 'entering', leaving && 'closing']
          return (
            <div
              key={tab.id}
              className={['tab', ...state].filter(Boolean).join(' ')}
              // в узкой вкладке остаётся одна иконка: название подсказывает title
              title={names[tab.kind]}
              aria-hidden={leaving || undefined}
              data-id={tab.id}
              onAnimationEnd={(event) => {
                if (event.target !== event.currentTarget) return
                if (leaving) finishClose(tab.id)
                else setSettled((set) => new Set(set).add(tab.id))
              }}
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
                <Icon />
                <FadeText>{names[tab.kind]}</FadeText>
              </button>
              {alive.length > 1 ? (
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
    </div>
  )
}
