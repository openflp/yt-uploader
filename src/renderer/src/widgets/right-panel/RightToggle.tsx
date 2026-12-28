import { Hint } from '@/components/ui/tooltip'
import { SidebarIcon } from '@/shared/ui/icons'
import { useRightPanel } from './model'

export function RightToggle() {
  const { open, toggle } = useRightPanel()
  const label = open ? 'Скрыть правую панель' : 'Показать правую панель'
  return (
    <Hint label={label}>
      <button type="button" className="icon-btn right-toggle" aria-label={label} aria-pressed={open} onClick={toggle}>
        <SidebarIcon side="right" off={!open} />
      </button>
    </Hint>
  )
}
