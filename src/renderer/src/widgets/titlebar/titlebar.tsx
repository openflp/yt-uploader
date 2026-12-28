import type { ReactNode } from 'react'
import { useEffect } from 'react'
import { safeMode } from '@/shared/lib/safe-mode'
import { notify } from '@/shared/lib/notify'
import { isMac } from '@/shared/lib/platform'
import { useI18n } from '@/shared/i18n'
import { SidebarToggle } from './titlebar-buttons'
import { IconMenu } from './titlebar-menus'
import { useCalmTitlebar, useStableOverlay } from './titlebar-layout'
import { TitlebarHost } from './titlebar-host'
import { TabStrip } from './tab-strip'
import { ZoomBubble } from './zoom-bubble'
import { syncZoomVar } from '@/features/settings'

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
  onToggleSidebar,
  actions,
  rightToggle,
  dialogs
}: {
  onPalette: () => void
  sidebarOpen: boolean
  onToggleSidebar: () => void
  actions: ReactNode
  rightToggle: ReactNode
  dialogs: ReactNode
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
        {actions}
        {rightToggle}
      </TitlebarHost>
      {/* Вкладки занимают всё свободное место между группами. */}
      <TitlebarHost id="tpl-titlebar-tabs-host" placement="center">
        <TabStrip sidebarOpen={sidebarOpen} />
      </TitlebarHost>
      {dialogs}
      <ZoomBubble />
    </>
  )
}
