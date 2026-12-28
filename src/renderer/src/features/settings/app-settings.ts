import { useSyncExternalStore } from 'react'
import { DEFAULT_APP_SETTINGS, type AppSettings, type AppSettingsSnapshot } from '@shared/types'

let current: AppSettingsSnapshot = { settings: DEFAULT_APP_SETTINGS, hardwareAccelerationLive: true, lowMemoryLive: true, efficiencySupported: false }
let touched = false
const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach((listener) => listener())
}

export function getAppSettings(): AppSettingsSnapshot {
  return current
}

export function subscribeAppSettings(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAppSettings(): AppSettingsSnapshot {
  return useSyncExternalStore(subscribeAppSettings, getAppSettings, getAppSettings)
}

export async function loadAppSettings(): Promise<void> {
  if (!window.appApi || touched) return
  try {
    const next = await window.appApi.getAppSettings()
    if (touched) return
    current = next
    emit()
  } catch {
    /* the main process may be unavailable */
  }
}

export function setAppSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): void {
  touched = true
  const previous = current.settings[key]
  current = { ...current, settings: { ...current.settings, [key]: value } }
  emit()
  window.appApi?.setAppSettings({ [key]: value }).catch(async (error: unknown) => {
    console.error('Settings not saved', error)
    // Показываем то, что действует на самом деле: запись не удалась.
    try {
      current = await window.appApi!.getAppSettings()
    } catch {
      current = { ...current, settings: { ...current.settings, [key]: previous } }
    }
    emit()
    onSaveError()
  })
}

let onSaveError: () => void = () => undefined
