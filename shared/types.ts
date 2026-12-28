import type { LocaleId } from './i18n'
import type { LanguagePack } from './language-pack'
import type { ReleaseInfo } from './update'

export type MenuCommand =
  | 'about'
  | 'helpShortcuts'
  | 'palette'
  | 'reload'
  | 'settings'
  | 'toggleSidebar'
  | 'zoomIn'
  | 'zoomOut'
  | 'zoomReset'

export type ThemeChoice = 'system' | 'light' | 'dark'

/** Масштаб интерфейса в процентах. */
export const UI_SCALES: readonly number[] = [80, 90, 100, 110, 125, 150]

export interface AppSettings {
  uiScale: number
  theme: ThemeChoice
  hardwareAcceleration: boolean
  /** Режим экономии памяти: облегчённый Chromium. Применяется после перезапуска. */
  lowMemory: boolean
  backgroundThrottling: boolean
  /** Режим эффективности Windows 11, пока окно свёрнуто. */
  efficiencyMode: boolean
  alwaysOnTop: boolean
  restoreBounds: boolean
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'system',
  uiScale: 100,
  hardwareAcceleration: true,
  lowMemory: true,
  backgroundThrottling: true,
  efficiencyMode: false,
  alwaysOnTop: false,
  restoreBounds: true
}

export interface AppSettingsSnapshot {
  settings: AppSettings
  hardwareAccelerationLive: boolean
  /** значение lowMemory, с которым приложение реально запущено */
  lowMemoryLive: boolean
  /** Windows 11: только там есть режим эффективности. */
  efficiencySupported: boolean
}

/** Репозиторий на GitHub: из него собраны все ссылки и адреса проверки обновлений. */
export const REPOSITORY = 'openflp/yt-uploader'
export const REPOSITORY_URL = `https://github.com/${REPOSITORY}`
export const RELEASES_URL = `${REPOSITORY_URL}/releases`
export const ISSUES_URL = `${REPOSITORY_URL}/issues/new`

export const IPC = {
  saveText: 'text:save',
  openRepository: 'shell:open-repository',
  openReleases: 'shell:open-releases',
  openRelease: 'shell:open-release',
  openIssues: 'shell:open-issues',
  reloadWindow: 'window:reload',
  setFullScreen: 'window:set-fullscreen',
  isFullScreen: 'window:is-fullscreen',
  fullScreenChanged: 'window:fullscreen',
  setLocale: 'app:locale',
  appVersion: 'app:version',
  checkUpdates: 'app:updates',
  getAppSettings: 'app:settings-get',
  setAppSettings: 'app:settings-set',
  loadLanguagePack: 'app:language-pack',
  closeQuery: 'window:close-query',
  closeConfirm: 'window:close-confirm',
  menu: 'menu:command'
} as const

type Call<Arg, Result> = { arg: Arg; result: Result }

/** Аргумент и ответ каждого канала renderer → main. Этими типами связаны preload и main. */
export interface IpcContract {
  [IPC.saveText]: Call<{ text: string; name: string }, boolean>
  [IPC.openRepository]: Call<string, void>
  [IPC.openReleases]: Call<string, void>
  [IPC.openRelease]: Call<string, void>
  [IPC.openIssues]: Call<string, void>
  [IPC.reloadWindow]: Call<void, void>
  [IPC.setFullScreen]: Call<boolean, boolean>
  [IPC.isFullScreen]: Call<void, boolean>
  [IPC.setLocale]: Call<LocaleId, void>
  [IPC.appVersion]: Call<void, string>
  [IPC.checkUpdates]: Call<void, { current: string; versions: ReleaseInfo[] }>
  [IPC.getAppSettings]: Call<void, AppSettingsSnapshot>
  [IPC.setAppSettings]: Call<Partial<AppSettings>, AppSettingsSnapshot>
  [IPC.loadLanguagePack]: Call<void, LanguagePack | null>
  [IPC.closeConfirm]: Call<true, void>
}

export type IpcChannel = keyof IpcContract
