import { useI18n } from '@/shared/i18n'
import { SignIn } from './SignIn'
import './accounts.css'

/** Стартовый экран на всё окно, пока не подключён ни один аккаунт. */
export function Welcome() {
  const { pack } = useI18n()
  return (
    <main className="welcome">
      <div className="welcome-card">
        <h1>YT Uploader</h1>
        <p className="signin-note">{pack.welcomeLead}</p>
        <SignIn />
      </div>
    </main>
  )
}
