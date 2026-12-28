import { useEffect } from 'react'
import { getAppSettings, setAppSetting } from '@/features/settings/app-settings'
import { shortcutMatches } from '@/features/settings/prefs'
import { resetZoom, stepZoom } from '@/features/settings/zoom'
import { toggleFullScreen } from '@/shared/lib/fullscreen'

/** Оконные сочетания клавиш и ответ main-процессу на закрытие окна. */
export function useWindowKeys(onToggleSidebar: () => void): void {
  // main не закрывает окно, пока интерфейс не подтвердит; несохранённых данных здесь нет
  useEffect(() => window.appApi?.onCloseQuery(() => void window.appApi.confirmClose()), [])

  useEffect(() => {
    const actions = {
      quit: () => window.close(),
      reload: () => void window.appApi?.reloadWindow(),
      fullscreen: toggleFullScreen,
      sidebar: onToggleSidebar,
      onTop: () => setAppSetting('alwaysOnTop', !getAppSettings().settings.alwaysOnTop),
      settings: () => window.dispatchEvent(new CustomEvent('tpl-open-settings')),
      helpShortcuts: () => window.dispatchEvent(new CustomEvent('tpl-open-settings', { detail: 'shortcuts' })),
      zoomIn: () => stepZoom(1),
      zoomOut: () => stepZoom(-1),
      zoomReset: resetZoom
    }
    const onKey = (event: KeyboardEvent) => {
      const id = (Object.keys(actions) as (keyof typeof actions)[]).find((name) => shortcutMatches(name, event))
      if (!id) return
      event.preventDefault()
      if (!event.repeat || id === 'zoomIn' || id === 'zoomOut') actions[id]()
    }
    window.addEventListener('keydown', onKey)
    // пункты нативного меню macOS
    const off = window.appApi?.onMenu((command) => {
      if (command === 'reload' || command === 'helpShortcuts' || command === 'zoomIn' || command === 'zoomOut' || command === 'zoomReset') actions[command]()
    })
    return () => {
      window.removeEventListener('keydown', onKey)
      off?.()
    }
  }, [onToggleSidebar])
}
