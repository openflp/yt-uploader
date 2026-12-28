import { useI18n } from '@/shared/i18n'
import { Hint } from '@/shared/ui/tooltip'
import { SidebarIcon } from '@/shared/ui/icons'
import { useRightPanel } from './model'

export function RightToggle() {
  const { pack } = useI18n()
  const { open, toggle } = useRightPanel()
  const label = open ? pack.uiHideRight : pack.uiShowRight
  return (
    <Hint label={label}>
      <button type="button" className="icon-btn right-toggle" aria-label={label} aria-pressed={open} onClick={toggle}>
        <SidebarIcon side="right" off={!open} />
      </button>
    </Hint>
  )
}
