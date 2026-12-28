import { useI18n } from '@/shared/i18n'
import { BellIcon } from '@/shared/ui/icons'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { notify } from '@/shared/lib/notify'
import { useNotices } from '@/shared/model/notices'
import './right-panel.css'

export function BellButton() {
  const { pack } = useI18n()
  const { items, markRead, remove, clear } = useNotices()
  const unread = items.some((n) => !n.read)
  return (
    <DropdownMenu onOpenChange={() => markRead()}>
      <DropdownMenuTrigger asChild>
        <button type="button" className="icon-btn bell-btn" aria-label={pack.uiNotifications}>
          <BellIcon />
          {unread ? <i /> : null}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="notice-menu" side="bottom" align="end">
        {items.map((n) => (
          <DropdownMenuItem key={n.id} title={pack.uiClickToRemove} onSelect={(e) => { e.preventDefault(); remove(n.id) }}>
            <span className="notice-text" data-kind={n.kind}>
              <span>{n.text}</span>
              <small>{new Date(n.time).toLocaleTimeString()}</small>
            </span>
          </DropdownMenuItem>
        ))}
        {items.length ? null : <p className="notice-empty">{pack.uiNoNotices}</p>}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled={!items.length} onSelect={clear}>{pack.uiClear}</DropdownMenuItem>
        <DropdownMenuItem onSelect={(e) => { e.preventDefault(); notify({ kind: 'ok', text: pack.uiSampleNotice }) }}>{pack.uiTestNotice}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
