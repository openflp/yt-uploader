import { useEffect } from 'react'
import { getAppSettings, setAppSetting, useAppSettings } from '@/features/settings/app-settings'
import { formatChord, shortcutOf, type ShortcutId } from '@/features/settings/prefs'
import { useI18n } from '@/shared/i18n'
import { toggleFullScreen, useFullScreen } from '@/shared/lib/fullscreen'
import { ExpandIcon, PinIcon, ShrinkIcon, SidebarIcon } from '@/shared/ui/icons'
import type { Pack } from '@shared/i18n'
import { useRightPanel } from '@/widgets/right-panel/model'
import { openQuickPick, updateQuickPick, type QuickPickItem } from './quick-pick'

/**
 * «Настроить интерфейс»: режим выбора со списком переключателей (как Customize Layout в VS Code).
 * Выбор пункта переключает его и оставляет список открытым; галочки обновляются на лету.
 * Новый элемент интерфейса добавляется одной записью в layoutItems и одним case в toggle.
 */
const LAYOUT_ID = 'layout'

type LayoutInputs = {
  pack: Pack
  sidebarOpen: boolean
  rightOpen: boolean
  onTop: boolean
  fullscreen: boolean
}

let latest: LayoutInputs | null = null

function key(id: ShortcutId): string | undefined {
  const chord = shortcutOf(id)
  if (!chord) return undefined
  return chord.includes('Arrow') ? formatChord(chord) : chord
}

function layoutItems(state: LayoutInputs): QuickPickItem[] {
  const { pack } = state
  const items: QuickPickItem[] = [
    { id: 'sidebar', label: pack.layoutSidebar, icon: <SidebarIcon off={!state.sidebarOpen} />, shortcut: key('sidebar'), picked: state.sidebarOpen }
  ]
  items.push(
    { id: 'right', label: 'Правая панель', icon: <SidebarIcon side="right" off={!state.rightOpen} />, picked: state.rightOpen },
    { id: 'onTop', label: pack.settingsOnTop, icon: <PinIcon />, shortcut: key('onTop'), picked: state.onTop },
    { id: 'fullscreen', label: pack.layoutFullscreen, icon: state.fullscreen ? <ShrinkIcon /> : <ExpandIcon />, shortcut: key('fullscreen'), picked: state.fullscreen }
  )
  return items
}

function toggle(item: QuickPickItem): void {
  switch (item.id) {
    case 'right':
      useRightPanel.getState().toggle()
      break
    case 'sidebar':
      window.dispatchEvent(new CustomEvent('tpl-command', { detail: 'toggleSidebar' }))
      break
    case 'onTop':
      setAppSetting('alwaysOnTop', !getAppSettings().settings.alwaysOnTop)
      break
    case 'fullscreen':
      toggleFullScreen()
      break
  }
}

export function openLayoutPicker(options: { back?: boolean } = {}): void {
  if (!latest) return
  openQuickPick({
    id: LAYOUT_ID,
    title: latest.pack.customizeLayout,
    placeholder: latest.pack.layoutPlaceholder,
    items: layoutItems(latest),
    stay: true,
    back: options.back,
    onPick: toggle
  })
}

/** Монтируется один раз в TitleBar: держит актуальное состояние и обновляет галочки в открытом списке. */
export function useLayoutPickerSync(sidebarOpen: boolean): void {
  const { pack } = useI18n()
  const onTop = useAppSettings().settings.alwaysOnTop
  const fullscreen = useFullScreen()
  const rightOpen = useRightPanel((s) => s.open)
  const state: LayoutInputs = { rightOpen, pack, sidebarOpen, onTop, fullscreen }
  latest = state
  useEffect(() => {
    updateQuickPick(LAYOUT_ID, layoutItems(state))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pack, sidebarOpen, rightOpen, onTop, fullscreen])
}
