import { useEffect, type Dispatch, type SetStateAction } from 'react'
import { chordFromEvent, isReservedChord, setShortcut, shortcutConflicts, type ShortcutId } from '@/features/settings'
import { notify } from '@/shared/lib/notify'
import type { useI18n } from '@/shared/i18n'

export type Conflict = { id: ShortcutId; chord: string; others: ShortcutId[] } | null

export function useShortcutCapture(capture: ShortcutId | null, setCapture: (id: ShortcutId | null) => void, setConflict: Dispatch<SetStateAction<Conflict>>, pack: ReturnType<typeof useI18n>['pack']): void {
  useEffect(() => {
    if (!capture) return
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopPropagation()
      if (event.key === 'Escape') {
        setCapture(null)
        return
      }
      if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return
      const chord = chordFromEvent(event)
      if (!chord) return
      if (isReservedChord(chord)) {
        setCapture(null)
        notify({ kind: 'err', text: pack.settingsShortcutReserved })
        return
      }
      const others = shortcutConflicts(capture, chord)
      setCapture(null)
      if (others.length) {
        setConflict({ id: capture, chord, others })
        return
      }
      setShortcut(capture, chord)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [capture, notify, pack])
}
