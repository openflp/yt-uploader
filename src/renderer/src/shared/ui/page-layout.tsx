import { createContext, useContext, type ComponentProps, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cn } from 'cn'
import './page-layout.css'

/** Место под кнопки страницы в правой части шапки вкладки. */
export const ActionsSlot = createContext<HTMLElement | null>(null)

/** Скрытая страница не должна оставлять свои кнопки в шапке: портал не прячется вместе с ней. */
export function ActionsScope({ off, children }: { off: boolean; children: ReactNode }) {
  const slot = useContext(ActionsSlot)
  return <ActionsSlot.Provider value={off ? null : slot}>{children}</ActionsSlot.Provider>
}

/** Общий каркас страницы вкладки: кнопки в шапке, основная колонка и боковая. */
export function PageLayout({ actions, status, side, sideFirst, className, children, ...props }: ComponentProps<'div'> & {
  actions: ReactNode
  /** Итог действия или ошибка: над колонками. */
  status?: ReactNode
  side: ReactNode
  /** В узком окне боковая колонка встаёт выше основной, в широком едет за прокруткой. */
  sideFirst?: boolean
}) {
  const slot = useContext(ActionsSlot)
  return (
    <div className={cn('pl', className)} {...props}>
      <div className="pl-inner">
        {slot && createPortal(actions, slot)}
        <p role="status" className="pl-status">{status}</p>
        <div className="pl-grid" data-side-first={sideFirst ? '' : undefined}>
          <div className="pl-main">{children}</div>
          <div className="pl-side">{side}</div>
        </div>
      </div>
    </div>
  )
}

/** Поле с видимой подписью; для скринридера подпись есть у самого элемента. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pl-field">
      <span className="pl-label" aria-hidden="true">{label}</span>
      {children}
    </div>
  )
}
