// Палитра команд: команды, файлы и быстрый выбор. Части лежат в соседних файлах.
import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useLibrary, type Video } from '@/features/library'
import { Command, CommandDialog } from '@/shared/ui/command'
import { useI18n } from '@/shared/i18n'
import { usePaletteCommands, type PaletteCommand } from './palette-commands'
import { rankBy, scoreHay } from './palette-rank'
import { PaletteFooter } from './PaletteFooter'
import { PaletteHeader, type PaletteTab } from './PaletteHeader'
import { PickList } from './PickList'
import { ResultList } from './ResultList'
import { usePickMode } from './use-pick-mode'
import { HEAD, ROW, useVirtualList } from './use-virtual-list'

// сколько держим содержимое палитры живым после закрытия — чуть дольше анимации закрытия (.command-glass, 260–300мс)
const PALETTE_EXIT_MS = 320
const EMPTY_VIDEOS: Video[] = []
// клавиши, после которых активную строку нужно довести до видимой области
const NAV_KEYS = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp'])

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { pack } = useI18n()
  const tabs = [
    { id: 'all' as const, label: pack.all },
    { id: 'files' as const, label: pack.uiVideo },
    { id: 'commands' as const, label: pack.commands }
  ]
  // active = открыта ИЛИ ещё проигрывает анимацию закрытия: пока окно тает,
  // список, текст и вкладка остаются как были, а не очищаются раньше времени
  const [live, setLive] = useState(open)
  useEffect(() => {
    if (open) {
      setLive(true)
      return
    }
    const id = window.setTimeout(() => setLive(false), PALETTE_EXIT_MS)
    return () => window.clearTimeout(id)
  }, [open])
  const active = open || live
  const videos = useLibrary((state) => (active ? state.videos : EMPTY_VIDEOS))
  const select = useLibrary((state) => state.select)
  const [tab, setTab] = useState<PaletteTab>('all')
  const [query, setQuery] = useState('')
  const deferred = useDeferredValue(query)
  const q = deferred.trim().toLowerCase()
  const [cursor, setCursor] = useState(0)


  const mode = usePickMode(open, onClose)
  const { pick, commandRef, onPickKey, clearHeld } = mode

  const commands = usePaletteCommands(active)

  const pool = useMemo(
    () => (tab === 'commands' ? [] : videos.map((video) => ({ video, text: `${video.title} ${video.kind}`.toLowerCase() }))),
    [videos, tab]
  )
  const rankedFiles = useMemo(() => rankBy(pool, q, (row) => row.text), [pool, q])
  const rankedCommands = useMemo(() => rankBy(commands, q, (command) => command.label.toLowerCase()), [commands, q])
  const showCommands = tab === 'all' || tab === 'commands'
  const fileCount = rankedFiles.length
  const cmdCount = showCommands ? rankedCommands.length : 0
  const fileScore = rankedFiles[0] ? scoreHay(rankedFiles[0].text, q) : 0
  const commandScore = rankedCommands[0] ? scoreHay(rankedCommands[0].label.toLowerCase(), q) : 0
  const filesLead = !q || fileScore >= commandScore
  const fileBlock = fileCount ? HEAD + fileCount * ROW : 0
  const cmdBlock = cmdCount ? HEAD + cmdCount * ROW : 0
  const total = fileBlock + cmdBlock
  const filesTop = !filesLead && cmdBlock ? cmdBlock : 0
  const cmdsTop = filesLead ? fileBlock : 0
  const hits = fileCount + cmdCount
  const activeIndex = hits ? Math.min(cursor, hits - 1) : -1

  const filterKey = `${tab}:${q}`
  const [filterMark, setFilterMark] = useState(filterKey)
  if (filterMark !== filterKey) {
    setFilterMark(filterKey)
    setCursor(0)
  }

  // сброс — только когда окно уже полностью закрыто (после анимации)
  useEffect(() => {
    if (active) return
    setQuery('')
    setTab('all')
    setCursor(0)
    clearHeld()
  }, [active])

  const list = useVirtualList({ open, q, tab, total, filesTop, cmdsTop, fileBlock, cmdBlock, fileCount, cmdCount, filesLead, activeIndex, setCursor })
  const { revealRef, geomRef } = list

  const stepTab = (dir: -1 | 1) => {
    setTab((current) => {
      const index = tabs.findIndex((item) => item.id === current)
      return tabs[(index + dir + tabs.length) % tabs.length].id
    })
  }

  // Команда, открывшая режим выбора, возвращает true: палитра остаётся открытой.
  const runCommand = (command: PaletteCommand | undefined) => {
    if (command?.run() !== true) onClose()
  }

  const choose = (index: number) => {
    if (index < 0) return
    const filesFirst = filesLead || cmdCount === 0
    if (filesFirst) {
      if (index < fileCount) {
        select(rankedFiles[index].video.id)
        onClose()
        return
      }
      runCommand(rankedCommands[index - fileCount])
      return
    }
    if (index < cmdCount) {
      runCommand(rankedCommands[index])
      return
    }
    const file = rankedFiles[index - cmdCount]
    if (!file) return
    select(file.video.id)
    onClose()
  }

  const onCommandKey = (event: import('react').KeyboardEvent) => {
    // Tab переключает вкладки вперёд, Shift+Tab — назад; фокус остаётся в поиске.
    if (event.key === 'Tab') {
      event.preventDefault()
      stepTab(event.shiftKey ? -1 : 1)
      return
    }
    if (!hits && event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    if (NAV_KEYS.has(event.key)) revealRef.current = true
    const page = Math.max(1, Math.floor((geomRef.current.view || 320) / ROW) - 1)
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setCursor(Math.min(hits - 1, (activeIndex < 0 ? -1 : activeIndex) + 1))
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      setCursor(Math.max(0, (activeIndex < 0 ? 0 : activeIndex) - 1))
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      setCursor(0)
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      setCursor(hits - 1)
      return
    }
    if (event.key === 'PageDown') {
      event.preventDefault()
      setCursor(Math.min(hits - 1, (activeIndex < 0 ? 0 : activeIndex) + page))
      return
    }
    if (event.key === 'PageUp') {
      event.preventDefault()
      setCursor(Math.max(0, (activeIndex < 0 ? 0 : activeIndex) - page))
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      choose(activeIndex)
    }
  }

  const fileCursor = (index: number) => (filesLead || cmdCount === 0 ? index : cmdCount + index)
  const commandCursor = (index: number) => (filesLead || cmdCount === 0 ? fileCount + index : index)

  return (
    <CommandDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      title={pack.palette}
      description={pack.searchLong}
      className="command-glass"
    >
      <Command ref={commandRef} tabIndex={-1} shouldFilter={false} onKeyDown={pick ? onPickKey : onCommandKey}>
        <PaletteHeader pick={pick} query={query} setQuery={setQuery} tabs={tabs} tab={tab} setTab={setTab} stepTab={stepTab} />
        {pick ? (
          <PickList mode={{ ...mode, pick }} />
        ) : (
          <ResultList {...list} {...{ tab, total, fileCount, cmdCount, activeIndex, rankedFiles, rankedCommands, fileCursor, commandCursor, setCursor, choose }} />
        )}
        <PaletteFooter pick={pick} />
      </Command>
    </CommandDialog>
  )
}
