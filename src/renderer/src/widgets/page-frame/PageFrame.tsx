import type { ReactNode } from 'react'
import { useI18n } from '@/shared/i18n'
import { AxisScroll } from '@/shared/ui/axis-scroll'
import { Button } from '@/shared/ui/button'
import { ArrowLeftIcon, ArrowRightIcon } from '@/shared/ui/icons'
import './page-frame.css'

/** Страница вкладки: шапка со стрелками и заголовком по центру, под ней прокрутка с тенями сверху и снизу. */
export function PageFrame({ title, onBack, onForward, children }: { title: string; onBack?: () => void; onForward?: () => void; children: ReactNode }) {
  const { pack } = useI18n()
  return (
    <div className="page-frame">
      <header className="page-head">
        <div className="page-nav">
          <Button variant="ghost" size="icon-sm" aria-label={pack.navBack} disabled={!onBack} onClick={onBack}><ArrowLeftIcon /></Button>
          <Button variant="ghost" size="icon-sm" aria-label={pack.navForward} disabled={!onForward} onClick={onForward}><ArrowRightIcon /></Button>
        </div>
        <h1>{title}</h1>
      </header>
      <AxisScroll className="page-scroll" shade watch={title}>
        {(ref) => <div ref={ref} className="page-body"><div className="page-content">{children}</div></div>}
      </AxisScroll>
    </div>
  )
}
