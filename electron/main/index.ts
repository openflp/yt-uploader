import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, safeStorage, screen, session, shell } from 'electron'
import { packFor, type LocaleId } from '@shared/i18n'
import { parseLanguagePack } from '@shared/language-pack'
import { IPC, REPOSITORY_URL, type AppSettings, type MenuCommand } from '@shared/types'
import { WINDOW_COLORS, TITLEBAR_OVERLAY_HEIGHT, WINDOW_MIN_HEIGHT, WINDOW_MIN_WIDTH } from '@shared/titlebar'
import { attachTitlebar } from './titlebar'
import { createEfficiency, supportsEfficiency } from '../services/efficiency'
import { readAppSettings, readBounds, writeAppSettings, writeBounds } from '../services/settings'
import { restoreWindow } from '../services/window-state'
import { fetchVersions } from '../services/updates'
import { createIpcHandle, isTrustedSender, type AppPage } from '../services/ipc'
import { log } from '../services/log'
import { createQueue } from '../services/queue'
import { createQuota } from '../services/quota'
import { applyExtra, findUploaded, listPlaylists } from '../services/youtube-extras'
import { uploadVideo } from '../services/youtube-upload'
import { writeFileAtomic } from '../services/atomic-file'
import { createSecretStore, safeStorageCrypto } from '../services/secrets'
import { createYouTubeAuth } from '../services/youtube-auth'
import { assertAppSettings, assertBoolean, assertCloseConfirm, assertLocale, assertNone, assertAccountId, assertJsonPath, assertUploadBatch, assertJobAction, assertReleaseTag, assertReleasesUrl, assertRepositoryUrl, assertTextExport, issueReportUrl } from '../services/validate'

const here = dirname(fileURLToPath(import.meta.url))

function resolveAppIcon(file: string): string | undefined {
  const candidates = [
    join(here, '../../src/renderer/public', file),
    join(app.getAppPath(), 'out/renderer', file)
  ]
  return candidates.find((candidate) => existsSync(candidate))
}
let win: BrowserWindow | null = null
let crashDialog = false
// Язык без выбора пользователя: файл установщика, иначе английский. Дальше его задаёт renderer через IPC.setLocale.
function readInstallerLocale(): LocaleId | null {
  if (!app.isPackaged) return null
  try {
    const value = readFileSync(join(dirname(process.execPath), 'install-locale.txt'), 'utf8').trim()
    return value === 'ru' || value === 'en' ? value : null
  } catch {
    return null
  }
}

const installerLocale = readInstallerLocale()
let locale: LocaleId = installerLocale ?? 'en'
let allowClose = false
let quitting = false // идёт выход из приложения (Cmd+Q / app.quit)
let pendingQuit = false // закрытие окна прервано подтверждением; после него надо дойти до выхода
let hardwareLive = true
let lowMemoryLive = false

try {
  const startup = readAppSettings()
  hardwareLive = startup.hardwareAcceleration
  lowMemoryLive = startup.lowMemory
} catch (error) {
  log.error(error)
}
if (!hardwareLive) app.disableHardwareAcceleration()
if (lowMemoryLive) {
  // Режим экономии памяти. Переключатели Chromium читаются при запуске, поэтому смена настройки требует перезапуска.
  // Звуковой сервис живёт внутри основного процесса (минус отдельный процесс), V8 чаще собирает мусор в молодом поколении.
  app.commandLine.appendSwitch('disable-features', 'AudioServiceOutOfProcess,SpareRendererForSitePerProcess')
  app.commandLine.appendSwitch('js-flags', '--max-semi-space-size=1 --max-lazy')
}

let windowMaximized = false

function rememberBounds(): void {
  if (!win || !readAppSettings().restoreBounds) return
  // getNormalBounds: размер и место до разворачивания (и до сворачивания), а не «на весь экран»
  const bounds = win.getNormalBounds()
  // у свёрнутого окна isMaximized() даёт false, поэтому берём состояние, в котором его свернули
  const maximized = win.isMinimized() ? windowMaximized : win.isMaximized()
  try {
    writeBounds({ ...bounds, maximized })
  } catch (error) {
    log.error(error) // не мешать закрытию окна
  }
}

function windowColors() {
  return nativeTheme.shouldUseDarkColors ? WINDOW_COLORS.dark : WINDOW_COLORS.light
}

// Фон кнопок прозрачный: сквозь него видна страница.
function overlayColors() {
  return { color: '#00000000', symbolColor: windowColors().symbol }
}

// Фон окна и значки системных кнопок под текущую тему. Фон кнопок прозрачный: сквозь него видна страница.
function paintWindow(): void {
  if (!win || win.isDestroyed()) return
  win.setBackgroundColor(windowColors().panel)
  if (process.platform !== 'win32') return
  win.setTitleBarOverlay(overlayColors())
}

nativeTheme.on('updated', paintWindow)

// Масштаб меняет только содержимое и высоту системных кнопок. Размер окна и его минимум остаются прежними.
function applyScale(scale: number): void {
  if (!win || win.isDestroyed()) return
  const zoom = scale / 100
  win.webContents.setZoomFactor(zoom)
  if (process.platform === 'darwin') win.setWindowButtonPosition({ x: 14, y: Math.round((TITLEBAR_OVERLAY_HEIGHT * zoom - 12) / 2) })
  paintWindow()
}

function applyLiveSettings(settings: AppSettings): void {
  try {
    app.setLoginItemSettings({ openAtLogin: false })
  } catch (error) {
    log.error(error)
  }
  session.defaultSession.setSpellCheckerEnabled(false)
  if (!win) return
  nativeTheme.themeSource = settings.theme
  if (Math.abs(win.webContents.getZoomFactor() - settings.uiScale / 100) > 0.001) applyScale(settings.uiScale)
  win.setAlwaysOnTop(settings.alwaysOnTop)
  win.webContents.setBackgroundThrottling(settings.backgroundThrottling)
  updateEfficiency()
}

const setEfficiency = createEfficiency(() => app.getAppMetrics())

function updateEfficiency(): void {
  if (!supportsEfficiency() || !win || win.isDestroyed()) return
  const idle = (win.isMinimized() || !win.isVisible()) && !win.webContents.isCurrentlyAudible()
  setEfficiency(idle && readAppSettings().efficiencyMode)
}

function lockPageZoom(contents: Electron.WebContents): void {
  // Масштаб задаётся только настройкой: щипок и Ctrl+колесо его не меняют. Клавиши обрабатывает окно и пишет в настройку.
  const reset = () => {
    const zoom = readAppSettings().uiScale / 100
    if (contents.isDestroyed() || contents.getZoomFactor() === zoom) return
    contents.setZoomFactor(zoom)
  }
  reset()
  void contents.setVisualZoomLevelLimits(1, 1).catch(() => undefined)
  contents.on('zoom-changed', reset)
}

function L() {
  return packFor(locale)
}

function sendMenu(command: MenuCommand): void {
  win?.webContents.send(IPC.menu, command)
}

function macTemplate(text: ReturnType<typeof L>): Electron.MenuItemConstructorOptions[] {
  const sep: Electron.MenuItemConstructorOptions = { type: 'separator' }
  // Шорткаты живут в renderer: здесь только подписи.
  const cmd = (label: string, command: MenuCommand): Electron.MenuItemConstructorOptions => ({
    label,
    click: () => sendMenu(command)
  })
  return [
    { role: 'appMenu' },
    {
      label: text.file,
      submenu: [{ role: 'close' }]
    },
    {
      label: text.edit,
      submenu: [{ role: 'undo' }, { role: 'redo' }, sep, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }]
    },
    {
      label: text.view,
      submenu: [
        cmd(text.searchCommands, 'palette'),
        cmd(text.settings, 'settings'),
        sep,
        // TODO: подпись «показать/скрыть» зависит от состояния renderer — нужен отдельный IPC
        cmd(text.showList, 'toggleSidebar'),
        sep,
        { role: 'togglefullscreen' },
        { label: text.zoomIn, click: () => sendMenu('zoomIn') },
        { label: text.zoomOut, click: () => sendMenu('zoomOut') },
        { label: text.zoomReset, click: () => sendMenu('zoomReset') },
        sep,
        cmd(text.nativeReload, 'reload'),
        { role: 'toggleDevTools', label: text.nativeDevtools }
      ]
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        cmd(text.settingsShortcuts, 'helpShortcuts'),
        cmd(text.about, 'about'),
        { label: text.github, click: () => void shell.openExternal(REPOSITORY_URL) },
        { label: text.crashReport, click: () => void shell.openExternal(issueReportUrl('', text.crashTitle)) }
      ]
    }
  ]
}

function buildMenu(): void {
  const text = L()
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate(macTemplate(text)))
    return
  }
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: text.view,
      submenu: [
        { label: text.nativeReload, click: () => sendMenu('reload') },
        { role: 'toggleDevTools', label: text.nativeDevtools }
      ]
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function installCsp(): void {
  const dev = Boolean(process.env.ELECTRON_RENDERER_URL)
  // В dev Vite вставляет inline-преамбулу React Refresh. В сборке воркеры
  // могут подниматься через blob, а стили дописываются в <style>.
  const policy = dev
    ? "default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' ws: http://localhost:*"
    : "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-src 'none'"
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [policy]
      }
    })
  })
}

// Без окна процесс бесполезен и держит блокировку второго экземпляра: показываем причину и выходим.
function failStartup(error: unknown): void {
  log.error('Window failed', error)
  dialog.showErrorBox('YT Uploader', error instanceof Error ? (error.stack ?? error.message) : String(error))
  win?.destroy()
  app.exit(1)
}

function openWindow(): void {
  createWindow().catch(failStartup)
}

async function createWindow(): Promise<void> {
  allowClose = false
  const appSettings = readAppSettings()
  const saved = appSettings.restoreBounds ? readBounds() : undefined
  const primary = screen.getPrimaryDisplay()
  const areas = [primary, ...screen.getAllDisplays().filter((display) => display.id !== primary.id)].map((display) => display.workArea)
  const restored = restoreWindow(saved, areas, { defaultWidth: 1120, defaultHeight: 700, minWidth: WINDOW_MIN_WIDTH, minHeight: WINDOW_MIN_HEIGHT })
  windowMaximized = restored.maximized
  nativeTheme.themeSource = appSettings.theme
  const windowIcon = resolveAppIcon(process.platform === 'win32' ? 'icon.ico' : 'icon.png')
  if (process.platform === 'darwin') {
    const dockIcon = resolveAppIcon('icon.png')
    if (dockIcon) app.dock?.setIcon(dockIcon)
  }
  win = new BrowserWindow({
    icon: windowIcon,
    width: restored.width,
    height: restored.height,
    minWidth: WINDOW_MIN_WIDTH,
    minHeight: WINDOW_MIN_HEIGHT,
    x: restored.x,
    y: restored.y,
    show: false,
    backgroundColor: windowColors().panel,
    // macOS: frame:false убирает светофор, поэтому там frame:true + скрытый заголовок
    frame: process.platform === 'darwin',
    titleBarStyle: 'hidden',
    ...(process.platform === 'darwin' ? { trafficLightPosition: { x: 14, y: Math.round((TITLEBAR_OVERLAY_HEIGHT - 12) / 2) } } : {}),
    titleBarOverlay:
      process.platform === 'win32'
        ? {
            // прозрачный фон: кнопки окна рисует ОС поверх страницы, и непрозрачный цвет не затемняется оверлеем диалога
            color: '#00000000',
            symbolColor: windowColors().symbol,
            height: TITLEBAR_OVERLAY_HEIGHT
          }
        : false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(here, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      backgroundThrottling: appSettings.backgroundThrottling,
      additionalArguments: installerLocale ? [`--tpl-locale=${installerLocale}`] : [],
      spellcheck: false,
      zoomFactor: appSettings.uiScale / 100
    }
  })
  win.setAlwaysOnTop(appSettings.alwaysOnTop)
  lockPageZoom(win.webContents)
  // Chromium помнит масштаб по адресу страницы, поэтому после каждой загрузки ставим свой.
  win.webContents.on('did-finish-load', () => applyScale(readAppSettings().uiScale))
  win.on('maximize', () => {
    windowMaximized = true
  })
  win.on('unmaximize', () => {
    windowMaximized = false
  })
  try {
    await attachTitlebar(win, overlayColors)
    applyScale(appSettings.uiScale)
  } catch (error) {
    log.error('Titlebar failed', error)
  }
  // Разворачиваем прямо перед показом: maximize() сам показывает окно, и до отрисовки оно было бы пустым.
  win.once('ready-to-show', () => {
    if (restored.maximized) win?.maximize()
    win?.show()
  })
  const announceFullScreen = (on: boolean) => {
    if (win && !win.isDestroyed()) win.webContents.send(IPC.fullScreenChanged, on)
  }
  win.on('enter-full-screen', () => announceFullScreen(true))
  win.on('leave-full-screen', () => announceFullScreen(false))
  win.on('minimize', updateEfficiency)
  win.on('restore', updateEfficiency)
  win.on('show', updateEfficiency)
  win.on('hide', updateEfficiency)
  win.webContents.on('audio-state-changed', updateEfficiency)
  win.on('closed', () => {
    win = null
  })
  win.on('close', (event) => {
    if (!win) return
    const pageReady = !win.webContents.isLoading() && !win.webContents.isCrashed()
    if (allowClose) {
      rememberBounds()
      return
    }
    event.preventDefault()
    if (!pageReady) {
      // спросить некого: закрываем без подтверждения
      const exiting = quitting
      quitting = false
      setImmediate(() => {
        allowClose = true
        if (exiting) app.quit()
        else win?.close()
      })
      return
    }
    pendingQuit = quitting
    quitting = false
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
    win.webContents.send(IPC.closeQuery)
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  win.webContents.on('render-process-gone', (_event, details) => {
    if (!win || details.reason === 'clean-exit') return
    if (crashDialog) return
    crashDialog = true
    const text = L()
    const body = `${details.reason}\nexit ${details.exitCode}`
    void dialog
      .showMessageBox(win, {
        type: 'error',
        title: text.crashTitle,
        message: text.crashTitle,
        detail: `${text.crashLead}\n\n${body}`,
        buttons: [text.crashReload, text.crashReport],
        defaultId: 0,
        cancelId: 0,
        noLink: true
      })
      .then(async (result) => {
        if (result.response === 1) await shell.openExternal(issueReportUrl(body, text.crashTitle))
        if (!win?.isDestroyed()) win?.webContents.reload()
      })
      .finally(() => {
        crashDialog = false
      })
  })
  const loading = process.env.ELECTRON_RENDERER_URL ? win.loadURL(process.env.ELECTRON_RENDERER_URL) : win.loadFile(join(here, '../renderer/index.html'))
  loading.catch((error: { code?: string }) => {
    // ERR_ABORTED — загрузку прервала перезагрузка, это не сбой.
    if (error.code !== 'ERR_ABORTED') failStartup(error)
  })
}

function appPage(): AppPage {
  return { devUrl: app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL, indexFile: join(here, '../renderer/index.html') }
}

function settingsSnapshot(settings: AppSettings) {
  return { settings, hardwareAccelerationLive: hardwareLive, lowMemoryLive, efficiencySupported: supportsEfficiency() }
}

function registerIpc(): void {
  const handle = createIpcHandle(ipcMain, (event) => isTrustedSender(event, win?.webContents, appPage()))

  handle(IPC.saveText, assertTextExport, async (file) => {
    const result = await dialog.showSaveDialog(win!, {
      title: L().dialogExport,
      defaultPath: file.name,
      filters: [{ name: 'JSON', extensions: ['json'] }]
    })
    if (result.canceled || !result.filePath) return false
    await writeFile(result.filePath, file.text, 'utf8')
    return true
  })

  handle(IPC.openRepository, assertRepositoryUrl, (url) => shell.openExternal(url))
  handle(IPC.openReleases, assertReleasesUrl, (url) => shell.openExternal(url))
  handle(IPC.openRelease, assertReleaseTag, (url) => shell.openExternal(url))
  handle(IPC.openIssues, (value) => issueReportUrl(value, L().crashTitle), (url) => shell.openExternal(url))

  const secretsDir = join(app.getPath('userData'), 'secrets')
  const secrets = createSecretStore(secretsDir, safeStorageCrypto(safeStorage))
  const weakMarker = join(secretsDir, 'weak-ok')
  if (existsSync(weakMarker)) secrets.allowWeak()
  const auth = createYouTubeAuth({
    secrets,
    pageText: (ok) => ({ title: ok ? L().authDoneTitle : L().authDenied, text: L().authDoneText }),
    openExternal: (url) => shell.openExternal(url)
  })
  const importClientFile = async (file: string) => {
    if ((await stat(file)).size > 16_384) throw new Error('auth/bad-client-file')
    await auth.importClient((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''))
  }
  const userData = app.getPath('userData')
  const queue = createQueue({
    file: join(userData, 'queue.json'),
    secrets,
    quota: createQuota(join(userData, 'quota.json')),
    token: (id) => auth.accessToken(id),
    upload: uploadVideo,
    extra: applyExtra,
    find: findUploaded,
    onChange: () => { if (win && !win.isDestroyed()) win.webContents.send(IPC.queueChanged, queue.snapshot()) },
    onError: (error) => log.warn('Upload', error)
  })
  handle(IPC.uploadPlaylists, assertAccountId, async (id) => listPlaylists(await auth.accessToken(id)))
  handle(IPC.queueAdd, assertUploadBatch, (requests) => queue.add(requests))
  // очередь стартует, когда интерфейс уже может показать её и уведомить об итоге
  handle(IPC.queueList, assertNone, () => {
    queue.start()
    return queue.snapshot()
  })
  handle(IPC.queueAct, assertJobAction, ({ id, action }) => queue.act(id, action))
  handle(IPC.authImportPath, assertJsonPath, async (file) => (await importClientFile(file), true))
  handle(IPC.authCancel, assertNone, () => auth.cancel())
  handle(IPC.authSetActive, assertAccountId, (id) => auth.setActive(id))
  handle(IPC.authPersistent, assertNone, () => auth.persistent())
  handle(IPC.authAllowWeak, assertNone, async () => {
    await auth.allowWeak()
    writeFileAtomic(weakMarker, Buffer.alloc(0))
  })
  handle(IPC.authImportClient, assertNone, async () => {
    const picked = await dialog.showOpenDialog(win!, { properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] })
    const file = picked.filePaths[0]
    if (picked.canceled || !file) return false
    await importClientFile(file)
    return true
  })
  handle(IPC.authSignIn, assertNone, () => auth.signIn())
  handle(IPC.authAccounts, assertNone, () => auth.accounts())
  handle(IPC.authSignOut, assertAccountId, (id) => {
    queue.removeAccount(id)
    return auth.signOut(id)
  })

  handle(IPC.appVersion, assertNone, () => app.getVersion())
  handle(IPC.checkUpdates, assertNone, async () => ({ current: app.getVersion(), versions: await fetchVersions() }))

  handle(IPC.reloadWindow, assertNone, (_input, event) => {
    if (!event.sender.isDestroyed()) event.sender.reload()
  })

  handle(IPC.setFullScreen, assertBoolean, (on) => {
    win?.setFullScreen(on)
    return win?.isFullScreen() ?? false
  })
  handle(IPC.isFullScreen, assertNone, () => win?.isFullScreen() ?? false)

  handle(IPC.closeConfirm, assertCloseConfirm, () => {
    allowClose = true
    if (pendingQuit) {
      pendingQuit = false
      app.quit()
    } else win?.close()
  })

  handle(IPC.setLocale, assertLocale, (next) => {
    locale = next
    buildMenu()
  })
  handle(IPC.getAppSettings, assertNone, () => settingsSnapshot(readAppSettings()))
  handle(IPC.setAppSettings, assertAppSettings, (patch) => {
    const settings = writeAppSettings(patch)
    applyLiveSettings(settings)
    return settingsSnapshot(settings)
  })
  handle(IPC.loadLanguagePack, assertNone, async () => {
    const picked = await dialog.showOpenDialog({
      title: L().settingsPackLoad,
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile']
    })
    if (picked.canceled || !picked.filePaths[0]) return null
    const filePath = picked.filePaths[0]
    const info = await stat(filePath)
    if (!info.isFile() || info.size > 200_000) throw new Error('Некорректный языковой пакет')
    try {
      return parseLanguagePack(JSON.parse(await readFile(filePath, 'utf8')))
    } catch {
      throw new Error('Некорректный языковой пакет')
    }
  })
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.show()
    win.focus()
  })
  app.whenReady().then(() => {
    installCsp()
    buildMenu()
    registerIpc()
    applyLiveSettings(readAppSettings())
    openWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) openWindow()
    })
  })
  app.on('before-quit', () => {
    quitting = true
  })
  // macOS: приложение живёт без окон, окно возвращает activate
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}

export {}