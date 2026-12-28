import { copyFileSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { app } from 'electron'
import { UI_SCALES, DEFAULT_APP_SETTINGS, type AppSettings } from '@shared/types'

interface Bounds {
  x: number
  y: number
  width: number
  height: number
  maximized: boolean
}

interface Persisted {
  bounds?: Bounds
  app?: AppSettings
}

interface StoreLike<T> {
  get<K extends keyof T>(key: K): T[K]
  set<K extends keyof T>(key: K, value: T[K]): void
}

const require = createRequire(import.meta.url)
const Store = require('electron-store') as new (options?: { name?: string; cwd?: string; defaults?: Persisted; clearInvalidConfig?: boolean }) => StoreLike<Persisted>

let store: StoreLike<Persisted> | null = null

// Повреждённый файл настроек сбрасывается, а не останавливает запуск; прежнее содержимое остаётся в копии .broken.
function backupBrokenConfig(file: string): void {
  try {
    JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    if (!(error instanceof SyntaxError)) return
    try {
      copyFileSync(file, `${file}.broken`)
    } catch (copyError) {
      console.error(copyError)
    }
  }
}

function getStore(): StoreLike<Persisted> {
  if (!store) {
    backupBrokenConfig(join(app.getPath('userData'), 'app-template.json'))
    store = new Store({
      name: 'app-template',
      cwd: app.getPath('userData'),
      clearInvalidConfig: true,
      defaults: { app: DEFAULT_APP_SETTINGS }
    })
  }
  return store
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

export function readAppSettings(): AppSettings {
  const raw = getStore().get('app')
  const item = raw && typeof raw === 'object' ? raw : DEFAULT_APP_SETTINGS
  return {
    theme: item.theme === 'light' || item.theme === 'dark' ? item.theme : 'system',
    uiScale: UI_SCALES.includes(item.uiScale) ? item.uiScale : 100,
    hardwareAcceleration: asBool(item.hardwareAcceleration, DEFAULT_APP_SETTINGS.hardwareAcceleration),
    lowMemory: asBool(item.lowMemory, DEFAULT_APP_SETTINGS.lowMemory),
    backgroundThrottling: asBool(item.backgroundThrottling, DEFAULT_APP_SETTINGS.backgroundThrottling),
    efficiencyMode: asBool(item.efficiencyMode, DEFAULT_APP_SETTINGS.efficiencyMode),
    alwaysOnTop: asBool(item.alwaysOnTop, DEFAULT_APP_SETTINGS.alwaysOnTop),
    restoreBounds: asBool(item.restoreBounds, DEFAULT_APP_SETTINGS.restoreBounds)
  }
}

export function writeAppSettings(patch: Partial<AppSettings>): AppSettings {
  const next = { ...readAppSettings(), ...patch }
  getStore().set('app', next)
  return next
}

export function readBounds(): Bounds | undefined {
  return getStore().get('bounds')
}

export function writeBounds(bounds: Bounds): void {
  getStore().set('bounds', bounds)
}
