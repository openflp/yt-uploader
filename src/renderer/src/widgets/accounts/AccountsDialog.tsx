import { useCallback, useEffect, useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import type { Account } from '@shared/types'

/** Первый запуск и аккаунты: само открывается, пока не подключён ни один канал. */
export function AccountsHost() {
  const { pack } = useI18n()
  const [open, setOpen] = useState(false)
  const [accounts, setAccounts] = useState<Account[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [persistent, setPersistent] = useState(true)
  const [agreed, setAgreed] = useState(() => localStorage.getItem('yt-privacy') === '1')

  const refresh = useCallback(async () => {
    const list = (await window.appApi.accounts()) ?? []
    setAccounts(list)
    window.dispatchEvent(new CustomEvent('yt-accounts-changed', { detail: list }))
    setPersistent((await window.appApi.secretsPersistent()) ?? true)
    return list
  }, [])

  useEffect(() => {
    refresh().then((list) => setOpen(list.length === 0), () => setOpen(true))
  }, [refresh])

  useEffect(() => {
    const show = () => { setOpen(true); void refresh() }
    window.addEventListener('yt-open-accounts', show)
    return () => window.removeEventListener('yt-open-accounts', show)
  }, [refresh])

  const errors: Record<string, string> = {
    'auth/bad-client-file': pack.authBadFile,
    'auth/no-client': pack.authNoClient,
    'auth/has-accounts': pack.authHasAccounts,
    'auth/busy': pack.authBusy,
    'auth/timeout': pack.authTimeout,
    'auth/denied': pack.authDenied,
    'auth/reauth': pack.authReauth,
    'auth/no-channel': pack.authNoChannel,
    'auth/cancelled': pack.authDenied
  }

  const run = async (action: () => Promise<string>) => {
    setBusy(true)
    setMessage('')
    try {
      const done = await action()
      await refresh()
      setMessage(done)
    } catch (error) {
      const [, code = '', reason] = /(auth\/[a-z-]+)(?: (\w+))?/.exec(String(error)) ?? []
      setMessage((errors[code] ?? pack.authFailed) + (reason ? ` (${reason})` : ''))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{pack.authTitle}</DialogTitle>
            <DialogDescription>{pack.authIntro}</DialogDescription>
          </DialogHeader>
          <div
            className="flex min-h-0 flex-col gap-3 overflow-y-auto"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              const file = event.dataTransfer.files[0]
              if (file && agreed && !busy) void run(async () => ((await window.appApi.importDroppedClient(file)) ? pack.authImported : ''))
            }}
          >
            <ol className="list-decimal pl-5">
              {[pack.authStep1, pack.authStep2, pack.authStep3, pack.authStep4].map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p>{pack.authDrop}</p>
            <p className="text-muted-foreground">{pack.authPrivacy}</p>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={agreed} onChange={(event) => { setAgreed(event.target.checked); localStorage.setItem('yt-privacy', event.target.checked ? '1' : '0') }} />
              {pack.authAgree}
            </label>
            {!persistent && (
              <div className="flex flex-col items-start gap-2">
                <p>{pack.authWeak}</p>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => run(async () => { await window.appApi.allowWeakStorage(); return '' })}>{pack.authAllowWeak}</Button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={busy || !agreed} onClick={() => run(async () => ((await window.appApi.importOAuthClient()) ? pack.authImported : ''))}>
                {pack.authImport}
              </Button>
              <Button disabled={busy || !agreed} onClick={() => run(async () => { await window.appApi.signIn(); return '' })}>
                {busy ? pack.authWaiting : pack.authSignIn}
              </Button>
              {busy && <Button variant="ghost" onClick={() => void window.appApi.cancelSignIn()}>{pack.authCancel}</Button>}
            </div>
            <p role="status">{message}</p>
            {accounts.map((account) => (
              <div key={account.id} className="flex items-center justify-between gap-2">
                <label className="flex min-w-0 items-center gap-2">
                  <input type="radio" name="account" checked={!!account.active} disabled={busy} onChange={() => run(async () => { await window.appApi.setActiveAccount(account.id); return '' })} />
                  <span className="truncate">{account.title}</span>
                </label>
                <Button variant="destructive" size="sm" disabled={busy} onClick={() => run(async () => ((await window.appApi.signOut(account.id)).revoked ? '' : pack.authNotRevoked))}>
                  {pack.authSignOut}
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
