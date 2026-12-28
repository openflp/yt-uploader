import { RightPanel } from '@/widgets/right-panel/RightPanel'
import { useCallback, useEffect, useState } from 'react'
import { useWindowKeys } from './use-window-keys'


import { Toaster } from '@/components/ui/toast'
import { VideoSidebar } from '@/widgets/video-sidebar/VideoSidebar'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useLibrary } from '@/features/library/store'
import { useQuickPick } from '@/widgets/chrome/quick-pick'
import { CommandPalette, SidebarResizer, TitleBar } from '@/widgets/chrome/Chrome'
import { EditMenu } from '@/widgets/chrome/edit-menu'
import {
  readSidebarOpen,
  readSidebarWidth,
  writeSidebarOpen,
  writeSidebarWidth
} from '@/widgets/chrome/sidebar-layout'
import { loadAppSettings } from '@/features/settings/app-settings'
import { shortcutMatches } from '@/features/settings/prefs'
import { syncLocale } from '@/shared/i18n'

/**
 * Корневой компонент приложения: заголовок окна, боковая панель, редактор, плеер,
 * диалоги и командная палитра. Здесь же обрабатывается перетаскивание файлов в окно.
 */
export function App() {
  const [palette, setPalette] = useState(false)
  // openQuickPick() можно вызвать откуда угодно: палитра откроется сама.
  const quickPick = useQuickPick()
  useEffect(() => {
    if (quickPick) setPalette(true)
  }, [quickPick])
  const [sidebar, setSidebar] = useState(readSidebarWidth)
  const [sidebarOpen, setSidebarOpen] = useState(readSidebarOpen)
  useWindowKeys(useCallback(() => setSidebarOpen((open) => !open), []))
  // Первичная инициализация: локаль и настройки приложения.
  useEffect(() => {
    syncLocale()
    void loadAppSettings()
  }, [])

  // Сохранение состояния интерфейса (боковая панель, плеер, ширина панели).
  useEffect(() => {
    writeSidebarOpen(sidebarOpen)
  }, [sidebarOpen])

  useEffect(() => {
    writeSidebarWidth(sidebar)
  }, [sidebar])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('.settings-window[data-state="open"]')) return
      if (shortcutMatches('new', event)) {
        event.preventDefault()
        useLibrary.getState().select(null)
        return
      }
      if (!shortcutMatches('palette', event)) return
      event.preventDefault()
      setPalette((open) => !open)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Команды нативного меню (macOS), изменяющие локальное состояние App.
  useEffect(() => {
    const onCommand = (event: Event) => {
      const detail = event instanceof CustomEvent ? event.detail : null
      if (detail === 'palette') setPalette((open) => !open)
      if (detail === 'toggleSidebar') setSidebarOpen((open) => !open)
    }
    window.addEventListener('tpl-command', onCommand)
    // нативное меню macOS
    const off = window.appApi?.onMenu((command) => {
      if (command === 'settings') window.dispatchEvent(new CustomEvent('tpl-open-settings'))
      else onCommand(new CustomEvent('tpl-command', { detail: command }))
    })
    return () => {
      window.removeEventListener('tpl-command', onCommand)
      off?.()
    }
  }, [])


  return (
    <TooltipProvider delayDuration={300}>
      <div className="shell">
        <TitleBar
          onPalette={() => setPalette(true)}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
        />
        <div className={sidebarOpen ? 'workspace' : 'workspace sidebar-closed'}>
          <VideoSidebar collapsed={!sidebarOpen} onPalette={() => setPalette(true)} />
          <SidebarResizer width={sidebar} onWidth={setSidebar} onOpenChange={setSidebarOpen} collapsed={!sidebarOpen} />
          <div className="editor">
            <Toaster />
          </div>
          <RightPanel />
        </div>
        <EditMenu />
        <CommandPalette open={palette} onClose={() => setPalette(false)} />
      </div>
    </TooltipProvider>
  )
}