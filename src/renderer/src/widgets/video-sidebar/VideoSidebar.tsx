import { useLibrary } from '@/features/library/store'
import { FadeText } from '@/shared/ui/fade-text'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuShortcut, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useI18n } from '@/shared/i18n'
import { AboutIcon, AccountSwitchIcon, KeyboardIcon, QuitIcon, CloseIcon, PluginsIcon, PlusIcon, SearchIcon, SettingsIcon } from '@/shared/ui/icons'
import { ShortcutKeys } from '@/components/ui/kbd'
import { formatChord, shortcutOf, usePrefs } from '@/features/settings/prefs'
import './video-sidebar.css'

// заглушка, пока нет авторизации
const ACCOUNT = { name: 'Иванов Иван Иванович', email: 'ivanov@example.com' }
const initials = ACCOUNT.name.split(' ').slice(0, 2).map((part) => part[0]).join('')

export function VideoSidebar({ collapsed, onPalette }: { collapsed: boolean; onPalette: () => void }) {
  const { videos, selected, select, remove } = useLibrary()
  usePrefs()
  const { pack } = useI18n()
  const settingsKey = shortcutOf('settings')
  const newKey = shortcutOf('new')
  const paletteKey = shortcutOf('palette')
  return (
    <aside className="sidebar" aria-hidden={collapsed} inert={collapsed ? true : undefined}>
      <button type="button" className="sidebar-search sidebar-new" onClick={() => select(null)}>
        <PlusIcon />
        <span>Новое</span>
        {newKey ? <ShortcutKeys className="sidebar-search-key" shortcut={formatChord(newKey)} /> : null}
      </button>
      <button type="button" className="sidebar-search" onClick={onPalette}>
        <SearchIcon />
        <span>Поиск</span>
        {paletteKey ? <ShortcutKeys className="sidebar-search-key" shortcut={formatChord(paletteKey)} /> : null}
      </button>
      <button type="button" className="sidebar-search">
        <PluginsIcon />
        <span>Плагины</span>
      </button>
      <ul className="video-list">
        {videos.map((v) => (
          <li key={v.id} data-selected={v.id === selected ? '' : undefined}>
            <button type="button" className="video-row" onClick={() => select(v.id)}>
              <span>{v.title}</span>
              <small>{v.kind}</small>
            </button>
            <button type="button" className="icon-btn" aria-label="Убрать из списка" onClick={() => remove(v.id)}><CloseIcon /></button>
          </li>
        ))}
      </ul>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="account">
            <span className="account-avatar" aria-hidden="true">{initials}</span>
            <span className="account-text">
              <FadeText>{ACCOUNT.name}</FadeText>
              <small><FadeText>{ACCOUNT.email}</FadeText></small>
            </span>
            <AccountSwitchIcon />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="account-menu" side="top" align="start">
          <DropdownMenuItem onSelect={() => window.dispatchEvent(new CustomEvent('tpl-open-settings'))}>
            <SettingsIcon />
            <span>{pack.settings}</span>
            {settingsKey ? <DropdownMenuShortcut>{formatChord(settingsKey)}</DropdownMenuShortcut> : null}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => window.dispatchEvent(new CustomEvent('tpl-open-settings', { detail: 'shortcuts' }))}>
            <KeyboardIcon />
            <span>{pack.settingsShortcuts}</span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => window.dispatchEvent(new CustomEvent('tpl-open-about'))}>
            <AboutIcon />
            <span>О программе</span>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => window.close()}>
            <QuitIcon />
            <span>{pack.nativeQuit}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </aside>
  )
}
