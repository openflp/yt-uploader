import type { Pack } from '@shared/i18n'
import type { ShortcutId } from '@/features/settings/prefs'
import { DesktopIcon, PaletteIcon, KeyboardIcon, LanguageIcon, RefreshIcon } from './settings-icons'

export const SIDE_MIN = 176
export const SIDE_MAX = 300
export const SEARCH_DELAY = 200

export type SettingsSection = 'language' | 'shortcuts' | 'system' | 'updates' | 'appearance'

const SECTION_KEY = 'tpl.settings.section'
const SECTION_IDS: readonly SettingsSection[] = ['system', 'appearance', 'language', 'shortcuts', 'updates']

/** Иконка и группа каждой вкладки: между соседними вкладками разных групп рисуется разделитель. */
export const NAV_META: Record<SettingsSection, { icon: typeof KeyboardIcon; group: number }> = {
  system: { icon: DesktopIcon, group: 0 },
  appearance: { icon: PaletteIcon, group: 0 },
  language: { icon: LanguageIcon, group: 0 },
  shortcuts: { icon: KeyboardIcon, group: 0 },
  updates: { icon: RefreshIcon, group: 2 }
}

export function readStoredSection(): SettingsSection {
  try {
    const raw = window.localStorage.getItem(SECTION_KEY)
    return SECTION_IDS.find((id) => id === raw) ?? 'system'
  } catch {
    return 'system'
  }
}

export function writeStoredSection(id: SettingsSection): void {
  try {
    window.localStorage.setItem(SECTION_KEY, id)
  } catch {
    // хранилище недоступно: вкладка просто не запоминается
  }
}

export const LABEL: Record<ShortcutId, keyof Pack> = {
  new: 'newItem',
  palette: 'palette',
  settings: 'settings',
  sidebar: 'shortcutList',
  quit: 'nativeQuit',
  onTop: 'settingsOnTop',
  fullscreen: 'layoutFullscreen',
  zoomIn: 'zoomIn',
  zoomOut: 'zoomOut',
  zoomReset: 'zoomReset',
  reload: 'shortcutReload',
  helpShortcuts: 'settingsShortcuts',
}

export function sectionItems(id: SettingsSection, pack: Pack, extra: string[]): string[] {
  if (id === 'appearance') return [pack.settingsAppearance, pack.settingsTheme, pack.themeSystem, pack.themeLight, pack.themeDark, pack.settingsFont, pack.settingsScale]
  if (id === 'language') return [pack.language, pack.settingsPacks, pack.settingsPackLoad, pack.settingsPackSample, pack.settingsPackName, pack.settingsPackBase, 'Русский', 'English', ...extra]
  if (id === 'shortcuts') return [pack.settingsShortcuts, ...extra]
  if (id === 'updates') return [pack.settingsUpdates, pack.settingsUpdateCurrent, pack.settingsUpdateStartup, pack.settingsUpdateCheck, pack.settingsUpdateOpen]
  return [
    pack.settingsSystem,
    pack.settingsWindow,
    pack.settingsOnTop,
    pack.settingsRestore,
    pack.settingsPerformance,
    pack.settingsHardware,
    pack.settingsEfficiency,
    pack.settingsLowMemory
  ]
}

/** Сочетания по разделам меню: одно место для списка и для поиска. Что не попало ни в один раздел, идёт в последний. */
export const SHORTCUT_GROUPS: { title: 'file' | 'view' | 'window' | 'help'; ids: readonly ShortcutId[] }[] = [
  { title: 'file', ids: ['new', 'quit'] },
  { title: 'view', ids: ['sidebar', 'fullscreen', 'zoomIn', 'zoomOut', 'zoomReset', 'palette'] },
  { title: 'window', ids: ['onTop', 'settings', 'reload'] },
  { title: 'help', ids: ['helpShortcuts'] }
]
