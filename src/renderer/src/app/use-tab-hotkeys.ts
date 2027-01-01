import { useEffect } from 'react'
import { shortcutMatches } from '@/features/settings'
import { useTabs } from '@/features/tabs'

/** Вкладки с клавиатуры: закрыть, соседняя, по номеру, и главное действие страницы. */
export function useTabHotkeys(off: boolean): void {
  useEffect(() => {
    if (off) return
    const onKey = (event: KeyboardEvent) => {
      // в открытом окне клавиши принадлежат ему
      if (event.defaultPrevented || document.querySelector('[role="dialog"], [role="menu"]')) return
      const { tabs, activeId, select } = useTabs.getState()
      const step = (by: number) => select(tabs[(tabs.findIndex((tab) => tab.id === activeId) + by + tabs.length) % tabs.length]!.id)
      const main = event.ctrlKey || event.metaKey
      // Ctrl+Tab и на macOS с физическим Ctrl, поэтому сверх настроек
      const tabKey = event.ctrlKey && event.key === 'Tab'
      const digit = main && !event.shiftKey && !event.altKey ? /^Digit([1-9])$/.exec(event.code)?.[1] : undefined
      if (shortcutMatches('closeTab', event)) {
        if (!event.repeat) window.dispatchEvent(new CustomEvent('yt-close-tab'))
      } else if (shortcutMatches('nextTab', event) || (tabKey && !event.shiftKey)) step(1)
      else if (shortcutMatches('prevTab', event) || (tabKey && event.shiftKey)) step(-1)
      else if (digit) select((digit === '9' ? tabs[tabs.length - 1] : tabs[Number(digit) - 1])?.id ?? activeId)
      else if (shortcutMatches('save', event)) {
        if (!event.repeat) document.querySelector<HTMLButtonElement>('.editor > div:not([hidden]) [data-save]:not(:disabled)')?.click()
      } else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [off])
}
