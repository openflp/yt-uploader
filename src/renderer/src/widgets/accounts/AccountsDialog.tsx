import { useEffect, useState } from 'react'
import { useAccounts, useAuthAction } from '@/features/accounts'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { FadeText } from '@/shared/ui/fade-text'
import { CheckIcon } from '@/shared/ui/icons'
import { SignIn } from './SignIn'
import './accounts.css'

/** Список аккаунтов: щелчок делает активным, ниже добавление нового. */
export function AccountsHost() {
  const { pack } = useI18n()
  const accounts = useAccounts((state) => state.accounts)
  const { busy, message, run } = useAuthAction()
  const [open, setOpen] = useState(false)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    void useAccounts.getState().refresh()
    const show = (event: Event) => {
      setAdding(event instanceof CustomEvent && event.detail === 'add')
      setOpen(true)
      void useAccounts.getState().refresh()
    }
    window.addEventListener('yt-open-accounts', show)
    return () => window.removeEventListener('yt-open-accounts', show)
  }, [])

  return (
    <Dialog open={open && accounts.length > 0} onOpenChange={setOpen}>
      <DialogContent className="ask-dialog accounts-dialog" size="lg" closeLabel={pack.close}>
        <DialogHeader>
          <DialogTitle>{adding ? pack.accountAdd : pack.authTitle}</DialogTitle>
          <DialogDescription>{adding ? pack.accountAddHint : pack.accountPickHint}</DialogDescription>
        </DialogHeader>
        {adding ? (
          <>
            <SignIn onDone={() => setAdding(false)} />
            <Button variant="ghost" className="accounts-foot" onClick={() => setAdding(false)}>{pack.navBack}</Button>
          </>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
            <ul className="account-rows">
              {accounts.map((account) => (
                <li key={account.id}>
                  <button type="button" className="account-pick" aria-current={account.active ? 'true' : undefined} disabled={busy} onClick={() => void run(() => window.appApi.setActiveAccount(account.id))}>
                    {account.avatar ? <img className="account-avatar" src={account.avatar} alt="" /> : <span className="account-avatar" aria-hidden="true">{account.title.slice(0, 1).toUpperCase()}</span>}
                    <span><FadeText>{account.title}</FadeText>{account.email && <small><FadeText>{account.email}</FadeText></small>}</span>
                    {account.active && <CheckIcon />}
                  </button>
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(async () => ((await window.appApi.signOut(account.id)).revoked ? '' : pack.authNotRevoked))}>{pack.authSignOut}</Button>
                </li>
              ))}
            </ul>
            <p role="status">{message}</p>
            <Button variant="outline" className="accounts-foot" disabled={busy} onClick={() => setAdding(true)}>{pack.accountAdd}</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
