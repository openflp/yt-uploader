import { useEffect } from 'react'
import { useBrowser } from '@/features/browser'
import { useTabs } from '@/features/tabs'
import { keepBrowserTabs } from './browser-session'

/** Связь вкладок со страницами в main: сообщения оттуда и закрытие страниц вместе со вкладкой. */
export function useBrowserBridge(): void {
  useEffect(() => {
    const api = window.appApi
    const open = (url?: string) => {
      useTabs.getState().open('browser')
      const target = url || useBrowser.getState().data.home
      if (target) void api.browserGo(useTabs.getState().activeId, target)
    }
    const onOpen = (event: Event) => open((event as CustomEvent<string | null>).detail ?? undefined)
    window.addEventListener('yt-open-browser', onOpen)
    void api.browserData().then((data) => useBrowser.setState({ data }))
    const offState = api.onBrowserState((page) => {
      // ответ мог прийти уже после закрытия вкладки
      if (useTabs.getState().tabs.some((tab) => tab.id === page.tab)) useBrowser.setState((state) => ({ pages: { ...state.pages, [page.tab]: page } }))
    })
    const offData = api.onBrowserChanged((data) => useBrowser.setState({ data }))
    const offCommand = api.onBrowserCommand((command) => {
      if (command.type === 'open') return open(command.url)
      const { tabs, activeId, select } = useTabs.getState()
      const step = (by: number) => select(tabs[(tabs.findIndex((tab) => tab.id === activeId) + by + tabs.length) % tabs.length]!.id)
      if (command.key === 'newTab') open()
      else if (command.key === 'closeTab') window.dispatchEvent(new CustomEvent('yt-close-tab'))
      else if (command.key === 'address') window.dispatchEvent(new CustomEvent('yt-browser-address'))
      else if (command.key === 'bookmark' || command.key === 'history' || command.key === 'downloads' || command.key === 'find') window.dispatchEvent(new CustomEvent('yt-browser-key', { detail: command.key }))
      else step(command.key === 'nextTab' ? 1 : -1)
    })
    const offTabs = useTabs.subscribe((state, before) => {
      for (const old of before.tabs) {
        const now = state.tabs.find((tab) => tab.id === old.id)
        const has = (tab: typeof old) => [tab.kind, ...(tab.back ?? []), ...(tab.forward ?? [])].includes('browser')
        // вкладку закрыли или браузера не осталось даже в её истории
        if (has(old) && !(now && has(now))) {
          void api.browserClose(old.id)
          useBrowser.getState().drop(old.id)
        }
      }
    })
    const offSession = keepBrowserTabs()
    return () => {
      offSession()
      window.removeEventListener('yt-open-browser', onOpen)
      offState()
      offData()
      offCommand()
      offTabs()
    }
  }, [])
}
