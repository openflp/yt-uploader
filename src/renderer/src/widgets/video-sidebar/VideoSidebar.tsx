import { useLibrary } from '@/features/library'
import { useTabs } from '@/features/tabs'
import { FadeText } from '@/shared/ui/fade-text'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuShortcut, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { useI18n } from '@/shared/i18n'
import { AboutIcon, AccountSwitchIcon, KeyboardIcon, QuitIcon, CloseIcon, PluginsIcon, PlusIcon, SearchIcon, SettingsIcon } from '@/shared/ui/icons'
import { ShortcutKeys } from '@/shared/ui/kbd'
import { formatChord, shortcutOf, usePrefs } from '@/features/settings'
import { useEffect, useState } from 'react'
import type { Account } from '@shared/types'
import './video-sidebar.css'

export function VideoSidebar({ collapsed, onPalette }: { collapsed: boolean; onPalette: () => void }) {
  const { videos, selected, select, remove } = useLibrary()
  usePrefs()
  const { pack } = useI18n()
  const [account, setAccount] = useState<Account>()
  useEffect(() => {
    const pick = (list: Account[] = []) => setAccount(list.find((a) => a.active))
    const onChange = (event: Event) => pick((event as CustomEvent<Account[]>).detail)
    window.addEventListener('yt-accounts-changed', onChange)
    void window.appApi.accounts().then(pick, () => {})
    return () => window.removeEventListener('yt-accounts-changed', onChange)
  }, [])
  const name = account?.title ?? pack.authSignInShort
  const initials = account ? account.title.slice(0, 1).toUpperCase() : '?'
  const settingsKey = shortcutOf('settings')
  const newKey = shortcutOf('new')
  const paletteKey = shortcutOf('palette')
  return (
    <aside className="sidebar" aria-hidden={collapsed} inert={collapsed ? true : undefined}>
      <button type="button" className="sidebar-search sidebar-new" onClick={() => useTabs.getState().open('new')}>
        <PlusIcon />
        <span>{pack.uiNew}</span>
        {newKey ? <ShortcutKeys className="sidebar-search-key" shortcut={formatChord(newKey)} /> : null}
      </button>
      <button type="button" className="sidebar-search" onClick={onPalette}>
        <SearchIcon />
        <span>{pack.uiSearch}</span>
        {paletteKey ? <ShortcutKeys className="sidebar-search-key" shortcut={formatChord(paletteKey)} /> : null}
      </button>
      <button type="button" className="sidebar-search">
        <PluginsIcon />
        <span>{pack.uiPlugins}</span>
      </button>
      <ul className="video-list">
        {videos.map((v) => (
          <li key={v.id} data-selected={v.id === selected ? '' : undefined}>
            <button type="button" className="video-row" onClick={() => select(v.id)}>
              <span>{v.title}</span>
              <small>{{ video: pack.uiVideo, audio: pack.uiAudio, shorts: 'Shorts' }[v.kind]}</small>
            </button>
            <button type="button" className="icon-btn" aria-label={pack.uiRemoveFromList} onClick={() => remove(v.id)}><CloseIcon /></button>
          </li>
        ))}
      </ul>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="account">
            {account?.avatar
              ? <img className="account-avatar" src={account.avatar} alt="" />
              : <span className="account-avatar" aria-hidden="true">{initials}</span>}
            <span className="account-text">
              <FadeText>{name}</FadeText>
              <small><FadeText>YouTube</FadeText></small>
            </span>
            <AccountSwitchIcon />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="account-menu" side="top" align="start">
          <DropdownMenuItem onSelect={() => window.dispatchEvent(new CustomEvent('yt-open-accounts'))}>
            <AccountSwitchIcon />
            <span>{pack.authTitle}</span>
          </DropdownMenuItem>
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
            <span>{pack.uiAbout}</span>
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
