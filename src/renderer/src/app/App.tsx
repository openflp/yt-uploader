import { BellButton, RightToggle } from '@/widgets/right-panel'
import { AccountsHost } from '@/widgets/accounts'
import { ImportIcon } from '@/shared/ui/icons'
import { useI18n } from '@/shared/i18n'
import { UploadForm } from '@/widgets/upload'
import { AboutHost, SettingsHost } from './titlebar-dialogs'
import { RightPanel, useRightPanel } from '@/widgets/right-panel'
import { UploadQueue } from '@/widgets/upload-queue'
import { useCallback, useEffect, useState } from 'react'
import { useWindowKeys } from './use-window-keys'


import { Toaster } from '@/shared/ui/toast'
import { VideoSidebar } from '@/widgets/video-sidebar'
import { TooltipProvider } from '@/shared/ui/tooltip'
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
import { PageFrame } from '@/widgets/page-frame'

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
        useTabs.getState().open('new')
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
  const { tabs, activeId, setKind, go } = useTabs()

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
            {tabs.map((tab) => {
              const active = tab.id === activeId
              // форма не размонтируется при «назад», чтобы выбранные файлы не терялись
              const hasUpload = [tab.kind, ...(tab.back ?? []), ...(tab.forward ?? [])].includes('upload')
              return (
                <div key={tab.id} hidden={!active} className={active ? 'flex min-h-0 flex-1 flex-col' : undefined}>
                  <PageFrame
                    title={tab.kind === 'upload' ? pack.uploadTitle : pack.tabNewTitle}
                    onBack={tab.back?.length ? () => go(tab.id, -1) : undefined}
                    onForward={tab.forward?.length ? () => go(tab.id, 1) : undefined}
                  >
                    {tab.kind === 'new' ? <HomePage items={[{ id: 'upload', label: pack.uploadTitle, icon: <ImportIcon />, open: () => setKind(tab.id, 'upload') }]} /> : null}
                    {hasUpload ? <div hidden={tab.kind !== 'upload'}><UploadForm onQueued={useRightPanel.getState().show} /></div> : null}
                  </PageFrame>
                </div>
              )
            })}
            <Toaster />
          </div>
          <RightPanel><UploadQueue /></RightPanel>
        </div>
        <EditMenu />
        <CommandPalette open={palette} onClose={() => setPalette(false)} />
      </div>
    </TooltipProvider>
  )
}