import { useEffect } from 'react'
import { getAppSettings, setAppSetting } from '@/shared/model/app-settings'
import { shortcutMatches } from '@/features/settings'
import { resetZoom, stepZoom } from '@/features/settings'
import { toggleFullScreen } from '@/shared/lib/fullscreen'

/** Оконные сочетания клавиш и ответ main-процессу на закрытие окна. */
export function useWindowKeys(onToggleSidebar: () => void, guard: (leave: () => void) => void): void {
  // main не закрывает окно, пока интерфейс не подтвердит; guard сначала спросит про несохранённые правки
  useEffect(() => window.appApi?.onCloseQuery(() => guard(() => void window.appApi.confirmClose())), [guard])

  useEffect(() => {
    const actions = {
      quit: () => window.close(),
      reload: () => guard(() => void window.appApi?.reloadWindow()),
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
  }, [onToggleSidebar, guard])
}
