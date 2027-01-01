import { openBrowser } from '@/features/browser'
import { useTabs } from '@/features/tabs'
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { formatChord, shortcutOf, usePrefs, type ShortcutId } from '@/features/settings'
import { useI18n } from '@/shared/i18n'
import { AboutIcon, BrowserIcon, BulkIcon, CloseIcon, FilePlusIcon, ImportIcon, KeyboardIcon, PlaylistIcon, PlusIcon, ProfileIcon, SettingsIcon, SidebarIcon } from '@/shared/ui/icons'

export type PaletteCommand = {
  id: string
  label: string
  shortcut?: string
  icon: ReactNode
  /** Вернуть true, если команда открыла режим выбора: палитра в этом случае остаётся открытой. */
  run: () => void | true
}

function openSettings(section?: string): void {
  window.dispatchEvent(new CustomEvent('tpl-open-settings', { detail: section }))
}

export function usePaletteCommands(active: boolean): PaletteCommand[] {
  const { pack } = useI18n()
  const prefs = usePrefs()
  return useMemo(() => {
    const key = (id: ShortcutId) => {
      const chord = shortcutOf(id)
      if (!chord) return undefined
      return chord.includes('Arrow') ? formatChord(chord) : chord
    }
    const send = (name: string, detail?: string) => () => { window.dispatchEvent(new CustomEvent(name, { detail })) }
    return [
      { id: 'new', label: pack.uiNew, shortcut: key('new'), icon: <FilePlusIcon />, run: () => useTabs.getState().open('new') },
      { id: 'upload', label: pack.uploadTitle, icon: <ImportIcon />, run: () => useTabs.getState().open('upload') },
      { id: 'playlist', label: pack.playlistNew, icon: <PlaylistIcon />, run: send('yt-new-playlist') },
      { id: 'bulk', label: pack.bulkTitle, icon: <BulkIcon />, run: send('yt-open-bulk') },
      { id: 'browser', label: pack.browserTitle, icon: <BrowserIcon />, run: () => openBrowser() },
      { id: 'closeTab', label: pack.shortcutCloseTab, shortcut: key('closeTab'), icon: <CloseIcon />, run: send('yt-close-tab') },
      { id: 'sidebar', label: pack.uiSidebar, shortcut: key('sidebar'), icon: <SidebarIcon />, run: send('tpl-command', 'toggleSidebar') },
      { id: 'account', label: pack.accountProfile, icon: <ProfileIcon />, run: () => openSettings('account') },
      { id: 'accountAdd', label: pack.accountAdd, icon: <PlusIcon />, run: send('yt-open-accounts', 'add') },
      { id: 'uploads', label: `${pack.settings}: ${pack.uploadDefaults}`, icon: <SettingsIcon />, run: () => openSettings('uploads') },
      { id: 'appearance', label: `${pack.settings}: ${pack.settingsAppearance}`, icon: <SettingsIcon />, run: () => openSettings('appearance') },
      { id: 'language', label: `${pack.settings}: ${pack.language}`, icon: <SettingsIcon />, run: () => openSettings('language') },
      { id: 'settings', label: pack.settings, shortcut: key('settings'), icon: <SettingsIcon />, run: () => openSettings() },
      { id: 'helpShortcuts', label: pack.settingsShortcuts, shortcut: key('helpShortcuts'), icon: <KeyboardIcon />, run: () => openSettings('shortcuts') },
      { id: 'about', label: pack.uiAbout, icon: <AboutIcon />, run: send('tpl-open-about') }
    ]
  }, [prefs, pack, active])
}
