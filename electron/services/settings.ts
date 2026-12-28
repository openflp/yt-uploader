import { copyFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'
import { UI_SCALES, DEFAULT_APP_SETTINGS, type AppSettings } from '@shared/types'
import { writeFileAtomic } from './atomic-file'
import { log } from './log'

interface Bounds {
  x: number
  y: number
  width: number
  height: number
  maximized: boolean
}

export const SETTINGS_VERSION = 1
const FILE = 'app-template.json'

interface Persisted {
  version: number
  bounds?: Bounds
  app?: AppSettings
}

interface Loaded {
  data: Persisted
  /** false: файл есть, но не прочитался; перезаписывать его нельзя. */
  writable: boolean
}

let loaded: Loaded | null = null

function backup(file: string, suffix: string): boolean {
  try {
    copyFileSync(file, `${file}.${suffix}`)
    return true
  } catch (error) {
    log.error(error)
    return false
  }
}

// Повреждённый файл настроек сбрасывается, а не останавливает запуск; прежнее содержимое остаётся в копии .broken.
// Перед сменой версии схемы (в обе стороны) тоже делается копия.
function load(file: string): Loaded {
  const empty: Persisted = { version: SETTINGS_VERSION }
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    const missing = (error as NodeJS.ErrnoException).code === 'ENOENT'
    if (!missing) log.error(error)
    return { data: empty, writable: missing }
  }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch (error) {
    log.error(error)
    return { data: empty, writable: backup(file, 'broken') }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { data: empty, writable: backup(file, 'broken') }
  const item = raw as Partial<Persisted>
  // версия 0: файл от electron-store, без поля version
  const version = typeof item.version === 'number' ? item.version : 0
  const writable = version === SETTINGS_VERSION || backup(file, `v${version}.bak`)
  return { data: { version: SETTINGS_VERSION, app: item.app, bounds: item.bounds }, writable }
}

const settingsFile = (): string => join(app.getPath('userData'), FILE)

function current(): Loaded {
  loaded ??= load(settingsFile())
  return loaded
}

function save(patch: Partial<Persisted>): void {
  const state = current()
  if (!state.writable) throw new Error('Файл настроек недоступен')
  const next = { ...state.data, ...patch }
  writeFileAtomic(settingsFile(), JSON.stringify(next, null, 2))
  state.data = next
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback
}

export function readAppSettings(): AppSettings {
  const raw = current().data.app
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
  save({ app: next })
  return next
}

export function readBounds(): Bounds | undefined {
  return current().data.bounds
}

export function writeBounds(bounds: Bounds): void {
  save({ bounds })
}
