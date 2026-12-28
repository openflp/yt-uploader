import { BellButton } from '@/widgets/right-panel/BellButton'
import { RightToggle } from '@/widgets/right-panel/RightToggle'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { safeMode } from '@/app/safe-mode'
import { notify } from '@/shared/lib/notify'
import { isMac } from '@/shared/lib/platform'
import { useI18n } from '@/shared/i18n'
import { AboutHost, SettingsHost } from './titlebar-dialogs'
import { SidebarToggle } from './titlebar-buttons'
import { IconMenu } from './titlebar-menus'
import { useCalmTitlebar, useStableOverlay } from './titlebar-layout'
import { TitlebarHost } from './titlebar-host'
import { ZoomBubble } from './zoom-bubble'
import { syncZoomVar } from '@/features/settings/zoom'

// О безопасном режиме сообщаем один раз за запуск.
let safeNoticeShown = false

function useSafeModeNotice(): void {
  const { pack } = useI18n()
  useEffect(() => {
    if (!safeMode || safeNoticeShown) return
    safeNoticeShown = true
    notify({ kind: 'ok', text: pack.safeModeOn })
  }, [pack])
}

export function TitleBar({
  onPalette,
  sidebarOpen,
  onToggleSidebar
}: {
  onPalette: () => void
  sidebarOpen: boolean
  onToggleSidebar: () => void
}) {
  useStableOverlay()
  useCalmTitlebar()
  useSafeModeNotice()
  useEffect(() => syncZoomVar(), [])
  return (
    <>
      {/* macOS: меню нативное (main/buildMenu), в окне его нет */}
      {isMac ? null : (
        <TitlebarHost id="tpl-titlebar-menu-host" placement="after-icon">
          <IconMenu onPalette={onPalette} onToggleSidebar={onToggleSidebar} />
        </TitlebarHost>
      )}
      {/* Левая группа над списком файлов: меню, кнопка sidebar и история файлов. Стрелок нет на стартовом экране — файлов ещё нет. */}
      <TitlebarHost id="tpl-titlebar-nav-host" placement="after-menu">
        <SidebarToggle open={sidebarOpen} onToggle={onToggleSidebar} />
      </TitlebarHost>
      {/* Правая группа: уведомления, правая панель (переключатели панелей рядом, как в VS Code). */}
      <TitlebarHost id="tpl-titlebar-panels-host" placement="before-controls">
        <BellButton />
        <RightToggle />
      </TitlebarHost>
      {/* Название по центру всего окна, а не свободного места между кнопками. */}
      {createPortal(<div className="app-title">YT Uploader</div>, document.body)}
      <SettingsHost />
      <AboutHost />
      <ZoomBubble />
    </>
  )
}
