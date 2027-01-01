import { ChannelList } from './channel-list'
import { openBrowser } from '@/features/browser'
import { DraftList } from './draft-list'
import { useTabs } from '@/features/tabs'
import { FadeText } from '@/shared/ui/fade-text'
import { Skeleton } from '@/shared/ui/skeleton'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { useI18n } from '@/shared/i18n'
import { AboutIcon, AccountSwitchIcon, CheckIcon, HelpIcon, KeyboardIcon, BrowserIcon, PluginsIcon, PlusIcon, ProfileIcon, QuitIcon, SearchIcon, SettingsIcon } from '@/shared/ui/icons'
import { ShortcutKeys } from '@/shared/ui/kbd'
import { formatChord, shortcutOf, usePrefs } from '@/features/settings'
import { useState } from 'react'
import type { Account } from '@shared/types'
import { activeAccount, useAccounts, useAuthAction } from '@/features/accounts'
import { notify } from '@/shared/lib/notify'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import './video-sidebar.css'

export function VideoSidebar({ collapsed, onPalette }: { collapsed: boolean; onPalette: () => void }) {
  usePrefs()
  const { pack } = useI18n()
  const accounts = useAccounts((state) => state.accounts)
  const loading = !useAccounts((state) => state.loaded)
  const account = activeAccount(accounts)
  const { run } = useAuthAction()
  const [leaving, setLeaving] = useState(false)
  const name = account?.title ?? pack.authSignInShort
  const open = (event: string, detail?: string) => window.dispatchEvent(new CustomEvent(event, { detail }))
  const avatar = (a: Account) => a.avatar
    ? <img className="account-avatar" src={a.avatar} alt="" />
    : <span className="account-avatar" aria-hidden="true">{a.title.slice(0, 1).toUpperCase()}</span>
  const settingsKey = shortcutOf('settings')
  const newKey = shortcutOf('new')
  const paletteKey = shortcutOf('palette')
  return (
    <aside className="sidebar" aria-hidden={collapsed} inert={collapsed ? true : undefined}>
      <button type="button" className="sidebar-search sidebar-new" onClick={() => useTabs.getState().open('new')}>
        <PlusIcon />
        <FadeText>{pack.uiNew}</FadeText>
        {newKey ? <ShortcutKeys className="sidebar-search-key" shortcut={formatChord(newKey)} /> : null}
      </button>
      <button type="button" className="sidebar-search" onClick={onPalette}>
        <SearchIcon />
        <FadeText>{pack.uiSearch}</FadeText>
        {paletteKey ? <ShortcutKeys className="sidebar-search-key" shortcut={formatChord(paletteKey)} /> : null}
      </button>
      <button type="button" className="sidebar-search" onClick={() => openBrowser()}>
        <BrowserIcon />
        <FadeText>{pack.browserTitle}</FadeText>
      </button>
      <button type="button" className="sidebar-search" onClick={() => notify({ kind: 'ok', text: pack.pluginsLater })}>
        <PluginsIcon />
        <FadeText>{pack.uiPlugins}</FadeText>
      </button>
      <DraftList />
      {account ? <ChannelList accountId={account.id} /> : <div className="flex-1" />}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" className="account">
            {loading ? (
              <>
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <span className="account-text gap-1.5"><Skeleton className="h-3 w-3/5" /><Skeleton className="h-2.5 w-2/5" /></span>
              </>
            ) : (
              <>
                {account ? avatar(account) : <span className="account-avatar" aria-hidden="true">?</span>}
                <span className="account-text"><FadeText>{name}</FadeText></span>
              </>
            )}
            <AccountSwitchIcon />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="account-menu" side="top" align="start">
          {account && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                {avatar(account)}
                <FadeText>{account.title}</FadeText>
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="account-menu">
                {accounts.map((a) => (
                  <DropdownMenuItem key={a.id} aria-current={a.active ? 'true' : undefined} onSelect={() => { if (!a.active) void run(() => window.appApi.setActiveAccount(a.id)) }}>
                    {avatar(a)}
                    <FadeText>{a.email || a.title}</FadeText>
                    {a.active && <CheckIcon className="ml-auto" />}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => open('yt-open-accounts', 'add')}><PlusIcon /><span>{pack.accountAdd}</span></DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => open('tpl-open-settings', 'account')}><ProfileIcon /><span>{pack.accountProfile}</span></DropdownMenuItem>
          <DropdownMenuItem onSelect={() => open('tpl-open-settings')}>
            <SettingsIcon />
            <span>{pack.settings}</span>
            {settingsKey ? <DropdownMenuShortcut>{formatChord(settingsKey)}</DropdownMenuShortcut> : null}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger><HelpIcon /><span>{pack.helpTitle}</span></DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="account-menu">
              <DropdownMenuItem onSelect={() => open('tpl-open-settings', 'shortcuts')}><KeyboardIcon /><span>{pack.settingsShortcuts}</span></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void window.appApi.openIssues('')}><AboutIcon /><span>{pack.helpReport}</span></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => open('tpl-open-about')}><AboutIcon /><span>{pack.uiAbout}</span></DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
          {account && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setLeaving(true)}><QuitIcon /><span>{pack.accountSignOut}</span></DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={leaving} onOpenChange={setLeaving}>
        <DialogContent className="ask-dialog" size="sm" closeLabel={pack.close} data-no-track-nav="">
          <DialogHeader>
            <DialogTitle>{pack.accountSignOutTitle}</DialogTitle>
            <DialogDescription>{account?.title}. {pack.accountSignOutText}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaving(false)}>{pack.authCancel}</Button>
            <Button variant="destructive" onClick={() => { setLeaving(false); if (account) void run(async () => { await window.appApi.signOut(account.id) }) }}>{pack.accountSignOut}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </aside>
  )
}
