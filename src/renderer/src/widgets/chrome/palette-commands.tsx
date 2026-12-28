import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { useLibrary } from '@/features/library/store'
import { formatChord, shortcutOf, usePrefs, type ShortcutId } from '@/features/settings/prefs'
import { useI18n } from '@/shared/i18n'
import { FilePlusIcon, KeyboardIcon, SettingsIcon } from '@/shared/ui/icons'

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
    return [
      { id: 'new', label: 'Новое', icon: <FilePlusIcon />, run: () => useLibrary.getState().select(null) },
      { id: 'settings', label: pack.settings, shortcut: key('settings'), icon: <SettingsIcon />, run: () => openSettings() },
      { id: 'helpShortcuts', label: pack.settingsShortcuts, shortcut: key('helpShortcuts'), icon: <KeyboardIcon />, run: () => openSettings('shortcuts') }
    ]
  }, [prefs, pack, active])
}
