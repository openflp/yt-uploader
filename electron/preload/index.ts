import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { AppApi } from '../../src/renderer/src/shared/api/window'
import { initCustomTitlebar, launchLocale } from './titlebar'
import type { LocaleId } from '@shared/i18n'
import type { JobAction, QueueSnapshot } from '@shared/upload'
import { IPC, RELEASES_URL, REPOSITORY_URL, type AppSettings, type AppSettingsSnapshot, type IpcChannel, type IpcContract, type MenuCommand, type UploadMeta } from '@shared/types'

function invoke<C extends IpcChannel>(
  channel: C,
  ...args: IpcContract[C]['arg'] extends void ? [] : [IpcContract[C]['arg']]
): Promise<IpcContract[C]['result']> {
  return ipcRenderer.invoke(channel, ...args)
}

const api = {
  platform: process.platform,
  // Язык из установщика (null, если не выбран): renderer берёт его, пока пользователь сам не переключил язык.
  installLocale: launchLocale(),
  saveText: (file: { text: string; name: string }) => invoke(IPC.saveText, file),
  openRepository: () => invoke(IPC.openRepository, REPOSITORY_URL),
  openReleases: () => invoke(IPC.openReleases, RELEASES_URL),
  openRelease: (tag: string) => invoke(IPC.openRelease, tag),
  appVersion: () => invoke(IPC.appVersion),
  checkUpdates: () => invoke(IPC.checkUpdates),
  openIssues: (details: string) => invoke(IPC.openIssues, details),
  reloadWindow: () => invoke(IPC.reloadWindow),
  setFullScreen: (on: boolean) => invoke(IPC.setFullScreen, on),
  isFullScreen: () => invoke(IPC.isFullScreen),
  onFullScreen: (callback: (on: boolean) => void): (() => void) => {
    const listener = (_event: unknown, on: boolean) => callback(on === true)
    ipcRenderer.on(IPC.fullScreenChanged, listener)
    return () => ipcRenderer.removeListener(IPC.fullScreenChanged, listener)
  },
  setLocale: (locale: LocaleId) => invoke(IPC.setLocale, locale),
  getAppSettings: () => invoke(IPC.getAppSettings),
  setAppSettings: (patch: Partial<AppSettings>) => invoke(IPC.setAppSettings, patch),
  loadLanguagePack: () => invoke(IPC.loadLanguagePack),
  confirmClose: () => invoke(IPC.closeConfirm, true),
  onCloseQuery: (callback: () => void): (() => void) => {
    const listener = () => callback()
    ipcRenderer.on(IPC.closeQuery, listener)
    return () => ipcRenderer.removeListener(IPC.closeQuery, listener)
  },
  importOAuthClient: () => invoke(IPC.authImportClient),
  // путь берётся только из настоящего файла, брошенного пользователем; читает его main
  importDroppedClient: (file: File) => invoke(IPC.authImportPath, webUtils.getPathForFile(file)),
  cancelSignIn: () => invoke(IPC.authCancel),
  setActiveAccount: (id: string) => invoke(IPC.authSetActive, id),
  secretsPersistent: () => invoke(IPC.authPersistent),
  allowWeakStorage: () => invoke(IPC.authAllowWeak),
  playlists: (accountId: string) => invoke(IPC.uploadPlaylists, accountId),
  // пути берутся только из файлов, выбранных пользователем
  addToQueue: (items: { meta: UploadMeta; video: File; thumbnail: File | null; captions: File | null }[]) => {
    const path = (file: File | null) => (file ? webUtils.getPathForFile(file) : null)
    return invoke(IPC.queueAdd, items.map(({ meta, video, thumbnail, captions }) => ({ ...meta, files: { video: webUtils.getPathForFile(video), thumbnail: path(thumbnail), captions: path(captions) } })))
  },
  queueList: () => invoke(IPC.queueList),
  queueAct: (id: string, action: JobAction) => invoke(IPC.queueAct, { id, action }),
  onQueue: (callback: (snapshot: QueueSnapshot) => void): (() => void) => {
    const listener = (_event: unknown, snapshot: QueueSnapshot) => callback(snapshot)
    ipcRenderer.on(IPC.queueChanged, listener)
    return () => ipcRenderer.removeListener(IPC.queueChanged, listener)
  },
  signIn: () => invoke(IPC.authSignIn),
  accounts: () => invoke(IPC.authAccounts),
  signOut: (id: string) => invoke(IPC.authSignOut, id),
  onMenu: (callback: (command: MenuCommand) => void): (() => void) => {
    const listener = (_event: unknown, command: MenuCommand) => callback(command)
    ipcRenderer.on(IPC.menu, listener)
    return () => ipcRenderer.removeListener(IPC.menu, listener)
  }
}

contextBridge.exposeInMainWorld('appApi', api satisfies AppApi)

// Перетаскивание не используется: без этого брошенный в окно файл открылся бы вместо приложения.
window.addEventListener('dragover', (event) => event.preventDefault())
window.addEventListener('drop', (event) => event.preventDefault())

initCustomTitlebar()