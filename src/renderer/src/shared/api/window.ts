import type { LocaleId } from '@shared/i18n'
import type { LanguagePack } from '@shared/language-pack'
import type { ReleaseInfo } from '@shared/update'
import type { JobAction, QueueSnapshot } from '@shared/upload'
import type { Account, AppSettings, AppSettingsSnapshot, MenuCommand, UploadMeta } from '@shared/types'

export interface AppApi {
  platform: NodeJS.Platform
  // Язык из установщика; null, если он не выбран (main передаёт его аргументом окна).
  installLocale: LocaleId | null
  saveText: (file: { text: string; name: string }) => Promise<boolean>
  openRepository: () => Promise<void>
  openReleases: () => Promise<void>
  openRelease: (tag: string) => Promise<void>
  appVersion: () => Promise<string>
  checkUpdates: () => Promise<{ current: string; versions: ReleaseInfo[] }>
  openIssues: (details: string) => Promise<void>
  reloadWindow: () => Promise<void>
  setFullScreen: (on: boolean) => Promise<boolean>
  isFullScreen: () => Promise<boolean>
  onFullScreen: (callback: (on: boolean) => void) => () => void
  setLocale: (locale: LocaleId) => Promise<void>
  getAppSettings: () => Promise<AppSettingsSnapshot>
  setAppSettings: (patch: Partial<AppSettings>) => Promise<AppSettingsSnapshot>
  loadLanguagePack: () => Promise<LanguagePack | null>
  confirmClose: () => Promise<void>
  onCloseQuery: (callback: () => void) => () => void
  importOAuthClient: () => Promise<boolean>
  importDroppedClient: (file: File) => Promise<boolean>
  cancelSignIn: () => Promise<void>
  setActiveAccount: (id: string) => Promise<void>
  secretsPersistent: () => Promise<boolean>
  allowWeakStorage: () => Promise<void>
  playlists: (accountId: string) => Promise<{ id: string; title: string }[]>
  addToQueue: (items: { meta: UploadMeta; video: File; thumbnail: File | null; captions: File | null }[]) => Promise<{ name: string; reason: string }[]>
  queueList: () => Promise<QueueSnapshot>
  queueAct: (id: string, action: JobAction) => Promise<void>
  onQueue: (callback: (snapshot: QueueSnapshot) => void) => () => void
  signIn: () => Promise<Account>
  accounts: () => Promise<Account[]>
  signOut: (id: string) => Promise<{ revoked: boolean }>
  onMenu: (callback: (command: MenuCommand) => void) => () => void
}
