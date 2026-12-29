import { useI18n } from '@/shared/i18n'
import type { CSSProperties, ReactNode } from 'react'
import { RIGHT_MAX, RIGHT_MIN, useRightPanel } from './model'
import { SIDEBAR_WIDTH_DEFAULT } from '@/shared/lib/sidebar-layout'
import './right-panel.css'

export function RightPanel({ children }: { children?: ReactNode }) {
  const { pack } = useI18n()
  const { open, width, setWidth } = useRightPanel()
  const drag = (x: number) => {
    const workspace = document.querySelector('.workspace')
    // предел: 240px редактора остаются не закрытыми панелью
    const size = (selector: string) => workspace?.querySelector<HTMLElement>(selector)?.offsetWidth ?? 0
    const shown = size(':scope > .right-panel:not(.closed)') || width
    const max = Math.max(RIGHT_MIN, size(':scope > .editor') - 240)
    // как слева: утянули за минимум — панель скрывается, вернули назад — показывается
    const move = (e: PointerEvent) => {
      const raw = shown + x - e.clientX
      const panel = useRightPanel.getState()
      if (panel.open ? raw < RIGHT_MIN - 40 : raw >= RIGHT_MIN - 20) {
        workspace?.classList.remove('rp-drag')
        panel.toggle()
      }
      setWidth(Math.min(raw, max))
    }
    const end = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      workspace?.classList.remove('rp-drag')
      document.documentElement.classList.remove('col-resizing')
    }
    workspace?.classList.add('rp-drag')
    document.documentElement.classList.add('col-resizing')
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }
  return (
    // панель лежит поверх редактора и не отнимает у него ширину: вкладки над ним не заезжают на панель
    <aside className={open ? 'right-panel' : 'right-panel closed'} style={{ '--rpw': `${width}px` } as CSSProperties} inert={open ? undefined : true}>
      <div
        className="resizer right-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label={pack.uiRightResize}
        aria-valuemin={RIGHT_MIN}
        aria-valuemax={RIGHT_MAX}
        aria-valuenow={width}
        tabIndex={open ? 0 : -1}
        onKeyDown={(e) => {
          const step = e.key === 'ArrowLeft' ? 16 : e.key === 'ArrowRight' ? -16 : 0
          if (step) setWidth(width + step)
          if (e.key === 'Home' || e.key === 'End') setWidth(e.key === 'Home' ? RIGHT_MIN : RIGHT_MAX)
        }}
        onPointerDown={(e) => e.button === 0 && drag(e.clientX)}
        onDoubleClick={() => setWidth(SIDEBAR_WIDTH_DEFAULT)}
      />
      <div className="h-full overflow-y-auto">{children}</div>
    </aside>
  )
}
