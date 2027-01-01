import { useState } from 'react'
import type { Mark } from '@shared/browser'
import { FadeText } from '@/shared/ui/fade-text'
import { Input } from '@/shared/ui/input'

interface Props { id: string; label: string; value: string; marks: Mark[]; onChange: (value: string) => void; onPick: (url: string) => void; end?: React.ReactNode }

/** Адресная строка со своими подсказками. Список стоит в потоке и сдвигает страницу: поверх неё DOM не виден. */
export function AddressField({ id, label, value, marks, onChange, onPick, end }: Props) {
  const [open, setOpen] = useState(false)
  const [index, setIndex] = useState(-1)
  const query = value.trim().toLowerCase()
  const hints = open && query ? [...new Map(marks.map((item) => [item.url, item])).values()].filter((item) => `${item.title} ${item.url}`.toLowerCase().includes(query)).slice(0, 6) : []
  // при закрытии список ещё доигрывает анимацию с последним содержимым
  const [last, setLast] = useState<Mark[]>([])
  if (hints.length && hints.map((item) => item.url).join('\n') !== last.map((item) => item.url).join('\n')) setLast(hints)
  const shown = hints.length ? hints : last
  const close = () => {
    setOpen(false)
    setIndex(-1)
  }
  const pick = (url: string) => {
    close()
    onPick(url)
  }
  return (
    <div className="browser-field">
      <div className="fld">
      <Input
        variant="bare" className="browser-address" role="combobox" aria-label={label} aria-expanded={hints.length > 0} aria-controls={id}
        aria-activedescendant={hints[index] ? `${id}-${index}` : undefined} placeholder={label} spellCheck={false} value={value}
        onChange={(event) => { onChange(event.target.value); setOpen(true); setIndex(-1) }}
        onFocus={(event) => event.target.select()}
        onBlur={close}
        onKeyDown={(event) => {
          if (!hints.length) return
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            const by = event.key === 'ArrowDown' ? 1 : -1
            setIndex((now) => (now < 0 && by < 0 ? hints.length - 1 : (now + by + hints.length) % hints.length))
          } else if (event.key === 'Escape') close()
          else if (event.key === 'Enter') {
            const chosen = hints[index]
            if (!chosen) return close()
            event.preventDefault()
            pick(chosen.url)
          }
        }}
      />
      {end}
      </div>
      {shown.length > 0 && (
        <ul id={id} className="browser-hints" role="listbox" data-state={hints.length ? 'open' : 'closed'} onAnimationEnd={() => { if (!hints.length) setLast([]) }}>
          {shown.map((item, at) => (
            <li key={item.url} id={`${id}-${at}`} role="option" aria-selected={at === index} onPointerDown={(event) => event.preventDefault()} onClick={() => pick(item.url)}>
              <FadeText>{item.title || item.url}</FadeText>
              <small><FadeText>{item.url}</FadeText></small>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
