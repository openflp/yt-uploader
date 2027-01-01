import { useBrowser } from '@/features/browser'
import { useTabs } from '@/features/tabs'

const KEY = 'yt-browser-tabs'
let restored = false

const saved = (): string[] => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(value) ? value.filter((url): url is string => typeof url === 'string').slice(0, 20) : []
  } catch {
    return []
  }
}

/** Вкладки браузера переживают перезапуск: запоминаются только их адреса. */
export function keepBrowserTabs(): () => void {
  if (!restored) {
    restored = true
    const before = useTabs.getState().activeId
    for (const url of saved()) {
      useTabs.getState().open('browser')
      void window.appApi.browserGo(useTabs.getState().activeId, url)
    }
    useTabs.getState().select(before)
  }
  const save = () => {
    const { pages } = useBrowser.getState()
    const open = useTabs.getState().tabs.filter((tab) => tab.kind === 'browser')
    // пока адреса восстановленных вкладок не пришли, прежний список не затираем
    if (open.length && open.every((tab) => !pages[tab.id])) return
    try {
      localStorage.setItem(KEY, JSON.stringify(open.flatMap((tab) => pages[tab.id]?.url || [])))
    } catch {
      // без хранилища вкладки просто не восстановятся
    }
  }
  const offPages = useBrowser.subscribe(save)
  const offTabs = useTabs.subscribe(save)
  return () => {
    offPages()
    offTabs()
  }
}
