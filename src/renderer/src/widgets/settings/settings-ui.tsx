
import { Switch } from '@/components/ui/switch'
import { createContext, useContext, type ReactNode } from 'react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { HelpTip } from '@/shared/ui/help-tip'
import { MoreIcon } from './settings-icons'

/** Строка поиска (в нижнем регистре) — доступна всем строкам настроек для подсветки. */
export const FindContext = createContext('')

/** Блоки с анимацией сообщают, что их высота устоялась: прокрутка и тени пересчитываются. */
export const SettleContext = createContext<() => void>(() => undefined)

/** Текст с подсветкой найденного фрагмента. */
export function Hl({ text }: { text: string }) {
  const needle = useContext(FindContext)
  if (!needle) return <>{text}</>
  const lower = text.toLowerCase()
  const parts: ReactNode[] = []
  let from = 0
  for (let at = lower.indexOf(needle); at !== -1; at = lower.indexOf(needle, from)) {
    if (at > from) parts.push(text.slice(from, at))
    parts.push(<mark key={at} className="st-mark">{text.slice(at, at + needle.length)}</mark>)
    from = at + needle.length
  }
  if (parts.length === 0) return <>{text}</>
  if (from < text.length) parts.push(text.slice(from))
  return <>{parts}</>
}

/** Название строки с необязательной подсказкой (?). */
function RowTitle({ title, hint, htmlFor }: { title: string; hint?: string; htmlFor?: string }) {
  const text = <b><Hl text={title} /></b>
  return (
    <span className="st-title">
      {htmlFor ? <label htmlFor={htmlFor}>{text}</label> : text}
      <HelpTip hint={hint} />
    </span>
  )
}

/**
 * Группа настроек: подпись над карточкой (название, счётчик, действие справа) и сама карточка.
 * Строки в карточке разделяет линия 1px с теми же боковыми отступами, что у текста строк.
 */
export function SettingsGroup({ title, count, action, role, label, children }: { title?: string; count?: number; action?: ReactNode; role?: string; label?: string; children: ReactNode }) {
  return (
    <div className="st-group">
      {title || action ? (
        <div className="st-group-head">
          {title ? (
            <p className="st-group-title">
              <Hl text={title} />
              {count !== undefined ? <span className="st-count">{count}</span> : null}
            </p>
          ) : <span />}
          {action}
        </div>
      ) : null}
      <div className="st-card" role={role} aria-label={label}>{children}</div>
    </div>
  )
}

/** Строка настройки: слева название и пояснение, справа элемент управления. */
export function SettingsRow({ title, hint, htmlFor, stack = false, children }: { title: string; hint?: string; htmlFor?: string; stack?: boolean; children?: ReactNode }) {
  return (
    <div className={stack ? 'st-row st-stack' : 'st-row'}>
      <span className="st-copy">
        <RowTitle title={title} htmlFor={htmlFor} />
        {hint ? <span className="st-hint"><Hl text={hint} /></span> : null}
      </span>
      {children}
    </div>
  )
}

export function SwitchRow({ title, hint, on, onChange }: { title: string; hint: string; on: boolean; onChange: (next: boolean) => void }) {
  return (
    <SettingsRow title={title} hint={hint}>
      <Switch variant="bare" className="st-switch" checked={on} aria-label={title} onCheckedChange={onChange} />
    </SettingsRow>
  )
}

/** Меню «⋯» в конце строки. */
export function RowMenu({ label, children, onCloseAutoFocus }: { label: string; children: ReactNode; onCloseAutoFocus?: (event: Event) => void }) {
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" className="icon-btn st-more" aria-label={label} onClick={(event) => event.stopPropagation()}>
          <MoreIcon />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={4} onCloseAutoFocus={onCloseAutoFocus}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
