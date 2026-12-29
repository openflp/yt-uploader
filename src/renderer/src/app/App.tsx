import { BellButton, RightToggle } from '@/widgets/right-panel'
import { AccountsHost } from '@/widgets/accounts'
import { ImportIcon } from '@/shared/ui/icons'
import { useI18n } from '@/shared/i18n'
import { UploadForm } from '@/widgets/upload'
import { AboutHost, SettingsHost } from './titlebar-dialogs'
import { RightPanel } from '@/widgets/right-panel'
import { useCallback, useEffect, useState } from 'react'
import { useWindowKeys } from './use-window-keys'


import { Toaster } from '@/shared/ui/toast'
import { VideoSidebar } from '@/widgets/video-sidebar'
import { TooltipProvider } from '@/shared/ui/tooltip'
import { useLibrary } from '@/features/library'
import { useQuickPick } from '@/widgets/command-palette'
import { CommandPalette } from '@/widgets/command-palette'
import { SidebarResizer } from '@/widgets/sidebar-resizer'
import { TitleBar } from '@/widgets/titlebar'
import { EditMenu } from '@/widgets/edit-menu'
import {
  readSidebarOpen,
  readSidebarWidth,
  writeSidebarOpen,
  writeSidebarWidth
} from '@/shared/lib/sidebar-layout'
import { loadAppSettings } from '@/shared/model/app-settings'
import { shortcutMatches } from '@/features/settings'
import { syncLocale } from '@/shared/i18n'
import { useTabs } from '@/features/tabs'
import { HomePage } from '@/widgets/home'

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
  const activeKind = useTabs((state) => state.tabs.find((tab) => tab.id === state.activeId)?.kind)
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

  const { pack } = useI18n()
  const { tabs, activeId, setKind } = useTabs()

  return (
    <TooltipProvider delayDuration={300}>
      <div className="shell">
        <TitleBar
          onPalette={() => setPalette(true)}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          actions={<BellButton />}
          rightToggle={<RightToggle />}
          dialogs={<><SettingsHost /><AboutHost /><AccountsHost /></>}
        />
        <div className={sidebarOpen ? 'workspace' : 'workspace sidebar-closed'}>
          <VideoSidebar collapsed={!sidebarOpen} onPalette={() => setPalette(true)} />
          <SidebarResizer width={sidebar} onWidth={setSidebar} onOpenChange={setSidebarOpen} collapsed={!sidebarOpen} />
          <div className="editor">
            {activeKind === 'new' ? <HomePage items={[{ id: 'upload', label: pack.uploadTitle, icon: <ImportIcon />, open: () => setKind(activeId, 'upload') }]} /> : null}
            {tabs.filter((tab) => tab.kind === 'upload').map((tab) => (
              <div key={tab.id} hidden={tab.id !== activeId} className="min-h-0 flex-1 overflow-y-auto"><UploadForm /></div>
            ))}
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