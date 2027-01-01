import { useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { useAccounts } from './store'

/** Действие с аккаунтом: занятость, понятная ошибка и обновление списка после него. */
export function useAuthAction() {
  const { pack } = useI18n()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const errors: Record<string, string> = {
    'auth/bad-client-file': pack.authBadFile,
    'auth/no-client': pack.authNoClient,
    'auth/has-accounts': pack.authHasAccounts,
    'auth/busy': pack.authBusy,
    'auth/timeout': pack.authTimeout,
    'auth/denied': pack.authDenied,
    'auth/reauth': pack.authReauth,
    'auth/no-channel': pack.authNoChannel,
    // отмену начал сам пользователь: сообщать не о чем
    'auth/cancelled': ''
  }

  const run = async (action: () => Promise<string | void>) => {
    setBusy(true)
    setMessage('')
    try {
      const done = await action()
      await useAccounts.getState().refresh()
      setMessage(done || '')
    } catch (error) {
      const [, code = '', reason] = /(auth\/[a-z-]+)(?: (\w+))?/.exec(String(error)) ?? []
      setMessage((errors[code] ?? pack.authFailed) + (reason ? ` (${reason})` : ''))
    } finally {
      setBusy(false)
    }
  }

  return { busy, message, run }
}
