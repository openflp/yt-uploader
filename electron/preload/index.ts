import { contextBridge, ipcRenderer } from 'electron'
import { initCustomTitlebar, launchLocale } from './titlebar'
import type { LanguagePack } from '@shared/language-pack'
import type { ReleaseInfo } from '@shared/update'
import { IPC, RELEASES_URL, REPOSITORY_URL, type AppSettings, type AppSettingsSnapshot, type MenuCommand } from '@shared/types'

const api = {
  platform: process.platform,
  // Язык из установщика (null, если не выбран): renderer берёт его, пока пользователь сам не переключил язык.
  installLocale: launchLocale(),
  saveText: (file: { text: string; name: string }): Promise<boolean> => ipcRenderer.invoke(IPC.saveText, file),
  openRepository: (): Promise<void> => ipcRenderer.invoke(IPC.openRepository, REPOSITORY_URL),
  openReleases: (): Promise<void> => ipcRenderer.invoke(IPC.openReleases, RELEASES_URL),
  openRelease: (tag: string): Promise<void> => ipcRenderer.invoke(IPC.openRelease, tag),
  appVersion: (): Promise<string> => ipcRenderer.invoke(IPC.appVersion),
  checkUpdates: (): Promise<{ current: string; versions: ReleaseInfo[] }> => ipcRenderer.invoke(IPC.checkUpdates),
  openIssues: (details: string): Promise<void> => ipcRenderer.invoke(IPC.openIssues, details),
  reloadWindow: (): Promise<void> => ipcRenderer.invoke(IPC.reloadWindow),
  setFullScreen: (on: boolean): Promise<boolean> => ipcRenderer.invoke(IPC.setFullScreen, on),
  isFullScreen: (): Promise<boolean> => ipcRenderer.invoke(IPC.isFullScreen),
  onFullScreen: (callback: (on: boolean) => void): (() => void) => {
    const listener = (_event: unknown, on: boolean) => callback(on === true)
    ipcRenderer.on(IPC.fullScreenChanged, listener)
    return () => ipcRenderer.removeListener(IPC.fullScreenChanged, listener)
  },
  setLocale: (locale: 'ru' | 'en'): Promise<void> => ipcRenderer.invoke(IPC.setLocale, locale),
  getAppSettings: (): Promise<AppSettingsSnapshot> => ipcRenderer.invoke(IPC.getAppSettings),
  setAppSettings: (patch: Partial<AppSettings>): Promise<AppSettingsSnapshot> => ipcRenderer.invoke(IPC.setAppSettings, patch),
  loadLanguagePack: (): Promise<LanguagePack | null> => ipcRenderer.invoke(IPC.loadLanguagePack),
  confirmClose: (): Promise<void> => ipcRenderer.invoke(IPC.closeConfirm, true),
  onCloseQuery: (callback: () => void): (() => void) => {
    const listener = () => callback()
    ipcRenderer.on(IPC.closeQuery, listener)
    return () => ipcRenderer.removeListener(IPC.closeQuery, listener)
  },
  onMenu: (callback: (command: MenuCommand) => void): (() => void) => {
    const listener = (_event: unknown, command: MenuCommand) => callback(command)
    ipcRenderer.on(IPC.menu, listener)
    return () => ipcRenderer.removeListener(IPC.menu, listener)
  }
}

contextBridge.exposeInMainWorld('appApi', api)

// Перетаскивание не используется: без этого брошенный в окно файл открылся бы вместо приложения.
window.addEventListener('dragover', (event) => event.preventDefault())
window.addEventListener('drop', (event) => event.preventDefault())

initCustomTitlebar()