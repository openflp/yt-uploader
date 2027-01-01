import { create } from 'zustand'
import type { Account } from '@shared/types'

interface AccountsState {
  /** false, пока main не ответил в первый раз. */
  loaded: boolean
  accounts: Account[]
  clientId: string
  /** false: нет keyring, вход живёт только до перезапуска. */
  persistent: boolean
  refresh: () => Promise<void>
}

export const useAccounts = create<AccountsState>((set) => ({
  loaded: false,
  accounts: [],
  clientId: '',
  persistent: true,
  refresh: async () => {
    try {
      const [accounts, clientId, persistent] = await Promise.all([window.appApi.accounts(), window.appApi.oauthClientId(), window.appApi.secretsPersistent()])
      set({ accounts: accounts ?? [], clientId: clientId ?? '', persistent: persistent ?? true, loaded: true })
    } catch {
      set({ loaded: true })
    }
    window.dispatchEvent(new CustomEvent('yt-accounts-changed'))
  }
}))

export const activeAccount = (accounts: Account[]) => accounts.find((account) => account.active)
