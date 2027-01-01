import { useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'

/** Вход по HTTP-авторизации: сайт просит логин и пароль до показа страницы. */
export function AuthForm({ tab, host }: { tab: number; host: string }) {
  const { pack } = useI18n()
  const [user, setUser] = useState('')
  const [password, setPassword] = useState('')
  const send = (cancel: boolean) => void window.appApi.browserEdit({ type: 'auth', tab, user, password, cancel })
  return (
    <form className="browser-auth" onSubmit={(event) => { event.preventDefault(); send(false) }}>
      <p>{host}</p>
      <div className="fld"><Input variant="bare" autoFocus aria-label="Login" placeholder="Login" autoComplete="off" value={user} onChange={(event) => setUser(event.target.value)} /></div>
      <div className="fld"><Input variant="bare" type="password" aria-label="Password" placeholder="Password" value={password} onChange={(event) => setPassword(event.target.value)} /></div>
      <Button type="submit">OK</Button>
      <Button type="button" variant="outline" onClick={() => send(true)}>{pack.authCancel}</Button>
    </form>
  )
}
