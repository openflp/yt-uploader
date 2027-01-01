import { useState } from 'react'
import { useAccounts, useAuthAction } from '@/features/accounts'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
// официальные значки Google, файлы не редактируются: видимый выбирает тема (accounts.css)
import googleDark from './google-g-dark.svg'
import googleLight from './google-g.svg'

/** Подключение: без client id сначала JSON, с ним сразу вход в Google. */
export function SignIn({ onDone }: { onDone?: () => void }) {
  const { pack } = useI18n()
  const clientId = useAccounts((state) => state.clientId)
  const persistent = useAccounts((state) => state.persistent)
  const { busy, message, run } = useAuthAction()
  const [agreed, setAgreed] = useState(() => localStorage.getItem('yt-privacy') === '1')
  // согласие спрашивается один раз: потом галочка не мешает входу
  const [asked] = useState(!agreed)

  const agree = (value: boolean) => {
    setAgreed(value)
    localStorage.setItem('yt-privacy', value ? '1' : '0')
  }
  const importFile = () => void run(async () => ((await window.appApi.importOAuthClient()) ? pack.authImported : ''))

  return (
    <div
      className="signin"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault()
        const file = event.dataTransfer.files[0]
        if (file && agreed && !busy && !clientId) void run(async () => ((await window.appApi.importDroppedClient(file)) ? pack.authImported : ''))
      }}
    >
      {!clientId && (
        <>
          <p>{pack.authIntro}</p>
          <ol className="signin-steps">
            {[pack.authStep1, pack.authStep2, pack.authStep3, pack.authStep4].map((step) => <li key={step}>{step}</li>)}
          </ol>
          <p className="signin-note">{pack.authDrop}</p>
        </>
      )}
      {asked && (
        <>
          <p className="signin-note">{pack.authPrivacy}</p>
          <label className="flex items-center gap-2">
            <Checkbox checked={agreed} onCheckedChange={(value) => agree(value === true)} />
            {pack.authAgree}
          </label>
        </>
      )}
      {!persistent && (
        <div className="flex flex-col items-start gap-2">
          <p className="signin-note">{pack.authWeak}</p>
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void run(() => window.appApi.allowWeakStorage())}>{pack.authAllowWeak}</Button>
        </div>
      )}
      {clientId ? (
        <Button variant="outline" className="signin-main signin-google" disabled={busy || !agreed} onClick={() => void run(async () => { await window.appApi.signIn(); onDone?.() })}>
          <img className="google-dark" src={googleDark} alt="" width={24} height={24} />
          <img className="google-light" src={googleLight} alt="" width={24} height={24} />
          {busy ? pack.authWaiting : pack.authGoogle}
        </Button>
      ) : (
        <Button className="signin-main" disabled={busy || !agreed} onClick={importFile}>{pack.authImport}</Button>
      )}
      {busy && clientId && <Button variant="ghost" className="signin-cancel" onClick={() => void window.appApi.cancelSignIn()}>{pack.authCancel}</Button>}
      <p role="status">{message}</p>
    </div>
  )
}
