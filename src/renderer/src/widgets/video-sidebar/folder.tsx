import type { ReactNode } from 'react'
import { CountBadge } from '@/shared/ui/count-badge'
import { FadeText } from '@/shared/ui/fade-text'
import { ChevronDownIcon } from '@/shared/ui/icons'

/** Сворачиваемая папка sidebar: прилипающий заголовок и строки под ним. */
export function Folder({ name, count, open, selected, action, onToggle, onSelect = onToggle, children }: {
  name: string
  count: number
  open: boolean
  selected?: boolean
  /** Кнопка с классом draft-action у правого края заголовка. */
  action?: ReactNode
  onToggle: () => void
  onSelect?: () => void
  children: ReactNode
}) {
  return (
    <>
      <div className="draft-head">
        <div className="draft-cap">
          <div className="draft-row" data-selected={selected ? '' : undefined}>
            <button type="button" className="draft-toggle" aria-label={name} aria-expanded={open} onClick={onToggle}><ChevronDownIcon /></button>
            <button type="button" className="video-row" onClick={onSelect}><FadeText>{name}</FadeText>{count ? <CountBadge count={count} /> : null}</button>
            {action}
          </div>
        </div>
      </div>
      <div className="draft-body" data-open={open ? '' : undefined} inert={!open}>
        <div>{children}</div>
      </div>
    </>
  )
}
