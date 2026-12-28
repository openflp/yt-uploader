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

export const REPOSITORY_URL = 'https://github.com/your-org/app-template'
export const RELEASES_URL = 'https://github.com/your-org/app-template/releases'
export const ISSUES_URL = 'https://github.com/your-org/app-template/issues/new'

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
