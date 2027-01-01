import { useEffect, useState } from 'react'
import { useAccounts, useAuthAction } from '@/features/accounts'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import type { QueueSnapshot } from '@shared/upload'
import { SettingsGroup, SettingsRow } from './settings-ui'

export function AccountPage() {
  const { pack } = useI18n()
  const accounts = useAccounts((state) => state.accounts)
  const clientId = useAccounts((state) => state.clientId)
  const { busy, message, run } = useAuthAction()
  const [replacing, setReplacing] = useState(false)
  const [quota, setQuota] = useState<QueueSnapshot['quota']>()

  useEffect(() => {
    void useAccounts.getState().refresh()
    void window.appApi.queueList().then((snapshot) => setQuota(snapshot.quota), () => {})
  }, [])

  return (
    <section className="st-page">
      <SettingsGroup title={pack.accountProfile}>
        {accounts.map((account) => (
          <SettingsRow key={account.id} title={account.title} hint={account.email || pack.accountNoEmail}>
            <span className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => void window.appApi.openLink(`https://www.youtube.com/channel/${account.id}`)}>{pack.accountChannel}</Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => void run(async () => ((await window.appApi.signOut(account.id)).revoked ? '' : pack.authNotRevoked))}>{pack.authSignOut}</Button>
            </span>
          </SettingsRow>
        ))}
        <SettingsRow title={pack.accountAdd}>
          <Button variant="outline" size="sm" onClick={() => window.dispatchEvent(new CustomEvent('yt-open-accounts', { detail: 'add' }))}>{pack.accountAdd}</Button>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title={pack.clientTitle}>
        <SettingsRow title={clientId ? `${clientId.slice(0, 18)}…` : pack.clientNone} hint={replacing ? pack.clientReplaceText : undefined}>
          <span className="flex gap-2">
            {replacing && <Button variant="ghost" size="sm" onClick={() => setReplacing(false)}>{pack.authCancel}</Button>}
            <Button
              variant={replacing ? 'destructive' : 'outline'}
              size="sm"
              disabled={busy}
              // при подключённых аккаунтах замена их отключит: нужен второй щелчок
              onClick={() => {
                if (accounts.length && !replacing) return setReplacing(true)
                setReplacing(false)
                void run(async () => ((await window.appApi.importOAuthClient(true)) ? pack.authImported : ''))
              }}
            >
              {pack.clientReplace}
            </Button>
          </span>
        </SettingsRow>
      </SettingsGroup>
      {quota && (
        <SettingsGroup title={pack.quotaTitle}>
          <SettingsRow title={pack.quotaUnits}><span>{quota.units} / {quota.unitsLimit}</span></SettingsRow>
          <SettingsRow title={pack.quotaUploads}><span>{quota.uploads} / {quota.uploadsLimit}</span></SettingsRow>
        </SettingsGroup>
      )}
      <p role="status">{message}</p>
    </section>
  )
}
