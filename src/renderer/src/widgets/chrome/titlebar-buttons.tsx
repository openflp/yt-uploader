import { Hint } from '@/components/ui/tooltip'
import { SidebarIcon } from '@/shared/ui/icons'
import { ariaChord, formatChord, useShortcut } from '@/features/settings/prefs'
import { useI18n } from '@/shared/i18n'

export function SidebarToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { pack } = useI18n()
  const chord = useShortcut('sidebar')
  const label = open ? pack.hideList : pack.showList
  return (
    <Hint label={chord ? `${label} · ${formatChord(chord)}` : label}>
      <button type="button" className="icon-btn" aria-label={label} aria-pressed={open} aria-keyshortcuts={ariaChord(chord) || undefined} onClick={onToggle}>
        <SidebarIcon off={!open} />
      </button>
    </Hint>
  )
}
