import { randomUUID } from 'node:crypto'
import { existsSync } from 'node:fs'
import { basename } from 'node:path'
import { BrowserWindow, dialog, nativeTheme, session, shell, WebContentsView, type DownloadItem, type Session } from 'electron'
import type { BrowserAction, BrowserBounds, BrowserCommand, BrowserData, BrowserEdit, PageState } from '@shared/browser'
import { WINDOW_COLORS } from '@shared/titlebar'
import { errorText, showPageMenu } from './browser-menu'
import { chromeUserAgent, createBrowserData, freeName, isWebUrl, toAddress } from './browser-data'

interface Deps {
  window: () => BrowserWindow | null | undefined
  file: string
  downloadsDir: () => string
  /** Язык интерфейса: сайты получают его в Accept-Language. */
  language: () => string
  onState: (state: PageState) => void
  onData: (data: BrowserData) => void
  onCommand: (command: BrowserCommand) => void
}

/** Разрешения, которые не открывают сайту доступ к устройствам и данным. */
const ALLOWED = new Set(['fullscreen', 'clipboard-sanitized-write'])

const SCROLLBARS = '::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track,::-webkit-scrollbar-corner{background:transparent}::-webkit-scrollbar-thumb{background:rgba(128,128,128,.5);border:3px solid transparent;border-radius:8px;background-clip:content-box}'

/**
 * Страницы вкладок «Браузер». Каждая — отдельный WebContentsView поверх окна: без preload, в песочнице,
 * в своей сессии. До IPC приложения и его секретов ей не дотянуться.
 */
export function createBrowser({ window, file, downloadsDir, language, onState, onData, onCommand }: Deps) {
  const data = createBrowserData(file)
  const pages = new Map<number, { view: WebContentsView; error: string; failed: string; pending: string; found: string; icon: string; auth: string; login?: (user?: string, password?: string) => void }>()
  const active = new Map<string, DownloadItem>()
  let ses: Session | undefined
  const changed = () => onData(data.snapshot())
  let ownAgent = ''
  let chromeAgent = ''
  // Google не принимает вход из встроенных браузеров и запрещает выдавать себя за другой: ему идёт настоящая строка
  const isGoogleSignIn = (url: string) => url.startsWith('https://accounts.google.com/')
  const languages = () => (language() === 'ru' ? 'ru-RU,ru,en-US,en' : 'en-US,en')
  // тему сайты получают из nativeTheme (prefers-color-scheme); здесь только фон до первой отрисовки
  const background = () => WINDOW_COLORS[nativeTheme.shouldUseDarkColors ? 'dark' : 'light'].content
  nativeTheme.on('updated', () => pages.forEach((page) => page.view.setBackgroundColor(background())))

  const setup = (): Session => {
    if (ses) return ses
    ses = session.fromPartition('persist:browser')
    ownAgent = ses.getUserAgent()
    chromeAgent = chromeUserAgent(ownAgent)
    ses.webRequest.onBeforeSendHeaders({ urls: ['https://accounts.google.com/*'] }, (details, done) => {
      done({ requestHeaders: { ...details.requestHeaders, 'User-Agent': ownAgent } })
    })
    // доступ к устройствам только после явного согласия, и лишь до закрытия приложения
    const granted = new Set<string>()
    const ASK: Record<string, [string, string]> = { media: ['камеру и микрофон', 'camera and microphone'], geolocation: ['местоположение', 'location'], notifications: ['уведомления', 'notifications'] }
    const keyOf = (url: string, permission: string) => `${URL.canParse(url) ? new URL(url).origin : url} ${permission}`
    ses.setPermissionRequestHandler((_contents, permission, done, details) => {
      const key = keyOf(details.requestingUrl, permission)
      const host = window()
      const what = ASK[permission]
      if (ALLOWED.has(permission) || granted.has(key)) return done(true)
      if (!what || !host || !details.requestingUrl.startsWith('https://')) return done(false)
      const ru = language() === 'ru'
      void dialog.showMessageBox(host, { type: 'question', buttons: ru ? ['Запретить', 'Разрешить'] : ['Block', 'Allow'], defaultId: 0, cancelId: 0, message: `${new URL(details.requestingUrl).origin} ${ru ? 'просит доступ:' : 'wants access to'} ${what[ru ? 0 : 1]}` }).then(({ response }) => {
        if (response === 1) granted.add(key)
        done(response === 1)
      })
    })
    ses.setPermissionCheckHandler((_contents, permission, origin) => ALLOWED.has(permission) || granted.has(keyOf(origin, permission)))
    ses.on('will-download', (_event, item) => {
      const id = randomUUID()
      const path = freeName(existsSync(data.folder()) ? data.folder() : downloadsDir(), item.getFilename())
      item.setSavePath(path)
      active.set(id, item)
      const record = (state: 'progress' | 'done' | 'cancelled' | 'failed') => {
        data.download({ id, path, name: basename(path), url: item.getURL().slice(0, 2048), received: item.getReceivedBytes(), total: item.getTotalBytes(), state })
        changed()
      }
      record('progress')
      item.on('updated', () => record('progress'))
      item.once('done', (_done, state) => {
        active.delete(id)
        record(state === 'completed' ? 'done' : state === 'cancelled' ? 'cancelled' : 'failed')
      })
    })
    return ses
  }

  const push = (tab: number) => {
    const page = pages.get(tab)
    if (!page || page.view.webContents.isDestroyed()) return
    const contents = page.view.webContents
    onState({
      tab,
      // не открывшийся адрес в webContents не остаётся, а он нужен строке и повтору
      // пока переход не закончен, getURL() отдаёт прежний адрес, а у новой страницы — пустую строку
      url: page.error ? page.failed : page.pending || contents.getURL(),
      title: contents.getTitle(),
      loading: contents.isLoadingMainFrame(),
      canGoBack: contents.navigationHistory.canGoBack(),
      canGoForward: contents.navigationHistory.canGoForward(),
      error: page.error,
      zoom: Math.round(contents.getZoomFactor() * 100),
      found: page.found,
      icon: page.icon,
      auth: page.auth
    })
  }

  const zoom = (tab: number, step: number) => {
    const contents = pages.get(tab)?.view.webContents
    if (!contents) return
    contents.setZoomLevel(step === 0 ? 0 : Math.max(-3, Math.min(5, contents.getZoomLevel() + step * 0.5)))
    push(tab)
  }

  const create = (tab: number) => {
    const host = window()
    if (!host) return undefined
    const view = new WebContentsView({ webPreferences: { session: setup(), sandbox: true, contextIsolation: true, nodeIntegration: false, webSecurity: true } })
    const page = { view, error: '', failed: '', pending: '', found: '', icon: '', auth: '' } as NonNullable<ReturnType<typeof pages.get>>
    pages.set(tab, page)
    view.setBackgroundColor(background())
    view.setVisible(false)
    host.contentView.addChildView(view)
    const contents = view.webContents

    contents.setWindowOpenHandler(({ url }) => {
      if (isWebUrl(url)) onCommand({ type: 'open', url })
      return { action: 'deny' }
    })
    // другие протоколы запустили бы внешние программы
    const guard = (event: Electron.Event, url: string) => {
      if (!isWebUrl(url)) event.preventDefault()
    }
    contents.on('will-navigate', guard)
    contents.on('will-redirect', guard)
    contents.on('did-start-navigation', (_event, url, inPlace, mainFrame) => {
      if (!mainFrame || inPlace) return
      page.error = ''
      page.login?.()
      page.login = undefined
      page.auth = ''
      page.pending = url
      // значок прежнего сайта не должен остаться на новом
      if (URL.canParse(url) && URL.canParse(contents.getURL()) && new URL(url).origin !== new URL(contents.getURL()).origin) page.icon = ''
      // смена строки посреди перехода перезапускает его, поэтому только когда она правда другая
      const agent = isGoogleSignIn(url) ? ownAgent : chromeAgent
      if (contents.getUserAgent() !== agent) contents.setUserAgent(agent)
      push(tab)
    })
    contents.on('did-fail-load', (_event, code, description, url, mainFrame) => {
      // -3: загрузку прервал сам пользователь или новый переход
      if (!mainFrame || code === -3) return
      page.error = errorText(description || String(code), language() === 'ru')
      page.failed = url
      page.pending = ''
      page.view.setVisible(false)
      push(tab)
    })
    contents.on('context-menu', (_event, info) => showPageMenu(host, contents, info, language() === 'ru', (url) => onCommand({ type: 'open', url })))
    // упавший процесс страницы оставил бы пустой прямоугольник
    contents.on('render-process-gone', () => {
      page.failed = page.pending || contents.getURL()
      page.pending = ''
      page.error = language() === 'ru' ? 'Страница перестала работать.' : 'The page crashed.'
      view.setVisible(false)
      push(tab)
    })
    contents.on('found-in-page', (_event, result) => {
      page.found = `${result.activeMatchOrdinal}/${result.matches}`
      push(tab)
    })
    contents.on('zoom-changed', (_event, direction) => zoom(tab, direction === 'in' ? 1 : -1))
    // значок скачивает main: CSP интерфейса не пускает чужие картинки, а data: разрешён
    contents.on('page-favicon-updated', (_event, icons) => {
      const source = icons.find(isWebUrl)
      if (!source) return
      void setup()
        .fetch(source)
        .then(async (response) => {
          const type = response.headers.get('content-type') ?? ''
          if (!response.ok || !type.startsWith('image/')) return
          const body = Buffer.from(await response.arrayBuffer())
          if (body.length > 100_000) return
          page.icon = `data:${type};base64,${body.toString('base64')}`
          if (data.setIcon(contents.getURL(), page.icon)) changed()
          push(tab)
        })
        .catch(() => {})
    })
    // логин и пароль только передаются сайту и нигде не сохраняются
    contents.on('login', (event, _details, info, callback) => {
      event.preventDefault()
      page.login?.()
      page.login = callback
      page.auth = info.host
      view.setVisible(false)
      push(tab)
    })
    const visited = (url: string) => {
      page.pending = ''
      data.visit(url, contents.getTitle())
      changed()
      push(tab)
    }
    contents.on('did-navigate', (_event, url) => visited(url))
    contents.on('did-navigate-in-page', (_event, url, mainFrame) => {
      if (mainFrame) visited(url)
    })
    contents.on('page-title-updated', (_event, title) => {
      data.retitle(contents.getURL(), title)
      changed()
      push(tab)
    })
    // полосы прокрутки сайта — тонкие и нейтральные, как в приложении
    contents.on('dom-ready', () => {
      void contents.insertCSS(SCROLLBARS, { cssOrigin: 'user' }).catch(() => {})
    })
    contents.on('did-start-loading', () => push(tab))
    contents.on('did-stop-loading', () => {
      page.pending = ''
      push(tab)
    })
    // главная страница готова раньше, чем догрузятся все её фреймы
    contents.on('did-frame-finish-load', () => push(tab))

    // пока фокус на странице, клавиши не доходят до интерфейса: вкладочные пересылаются
    contents.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return
      const main = input.control || input.meta
      const key = input.key.toLowerCase()
      const code = input.code
      const command = main && code === 'KeyT' ? 'newTab' : main && code === 'KeyW' ? 'closeTab' : input.control && key === 'tab' ? (input.shift ? 'prevTab' : 'nextTab') : main && code === 'KeyL' ? 'address' : main && code === 'KeyD' ? 'bookmark' : main && code === 'KeyH' ? 'history' : main && code === 'KeyJ' ? 'downloads' : main && code === 'KeyF' ? 'find' : null
      const step = main ? (code === 'Equal' || code === 'NumpadAdd' ? 1 : code === 'Minus' || code === 'NumpadSubtract' ? -1 : code === 'Digit0' || code === 'Numpad0' ? 0 : null) : null
      if (step !== null) zoom(tab, step)
      else if (main && code === 'KeyP') contents.print()
      else if (key === 'escape' && contents.isLoadingMainFrame()) contents.stop()
      else if (command) {
        if (command === 'address' || command === 'history' || command === 'downloads' || command === 'find') host.webContents.focus()
        onCommand({ type: 'key', key: command })
      } else if (key === 'f5' || (main && code === 'KeyR')) contents.reload()
      else if (input.alt && key === 'arrowleft') contents.navigationHistory.goBack()
      else if (input.alt && key === 'arrowright') contents.navigationHistory.goForward()
      else return
      event.preventDefault()
    })
    return page
  }

  const close = (tab: number) => {
    const page = pages.get(tab)
    if (!page) return
    pages.delete(tab)
    const host = window()
    if (host && !host.isDestroyed()) host.contentView.removeChildView(page.view)
    if (!page.view.webContents.isDestroyed()) page.view.webContents.close()
  }

  return {
    close,
    closeAll: (): void => [...pages.keys()].forEach(close),
    snapshot: (): BrowserData => data.snapshot(),
    /** null прячет страницу: над ней должно быть видно меню или окно приложения. */
    show(tab: number, bounds: BrowserBounds | null): void {
      const page = pages.get(tab)
      if (!page) return
      if (bounds) {
        const zoom = window()?.webContents.getZoomFactor() ?? 1
        page.view.setBorderRadius(Math.round((bounds.radius ?? 0) * zoom))
        page.view.setBounds({ x: Math.round(bounds.x * zoom), y: Math.round(bounds.y * zoom), width: Math.round(bounds.width * zoom), height: Math.round(bounds.height * zoom) })
      }
      page.view.setVisible(Boolean(bounds) && !page.error && !page.auth)
    },
    /** Снимок страницы: стоит на её месте, пока поверх открыт список интерфейса. */
    async capture(tab: number): Promise<string> {
      const contents = pages.get(tab)?.view.webContents
      if (!contents || contents.isDestroyed()) return ''
      const image = await contents.capturePage()
      return image.isEmpty() ? '' : `data:image/jpeg;base64,${image.toJPEG(85).toString('base64')}`
    },
    find(tab: number, text: string, forward: boolean, next: boolean): void {
      const page = pages.get(tab)
      if (!page) return
      if (text) page.view.webContents.findInPage(text, { forward, findNext: !next })
      else {
        page.view.webContents.stopFindInPage('clearSelection')
        page.found = ''
        push(tab)
      }
    },
    go(tab: number, input: string): void {
      const url = toAddress(input, data.engine())
      const page = url ? (pages.get(tab) ?? create(tab)) : undefined
      if (!url || !page) return
      page.error = ''
      page.pending = url
      // язык мог смениться после создания сессии
      setup().setUserAgent(chromeAgent, languages())
      page.view.webContents.setUserAgent(isGoogleSignIn(url) ? ownAgent : chromeAgent)
      // ошибка загрузки приходит в did-fail-load
      void page.view.webContents.loadURL(url).catch(() => {})
      page.view.webContents.focus()
      push(tab)
    },
    act(tab: number, action: BrowserAction): void {
      const contents = pages.get(tab)?.view.webContents
      if (!contents) return
      if (action === 'back') contents.navigationHistory.goBack()
      else if (action === 'forward') contents.navigationHistory.goForward()
      else if (action === 'reload') contents.reload()
      else if (action === 'stop') contents.stop()
      else if (action === 'zoomIn') zoom(tab, 1)
      else if (action === 'zoomOut') zoom(tab, -1)
      else if (action === 'zoomReset') zoom(tab, 0)
      else if (action === 'print') contents.print()
      else if (isWebUrl(contents.getURL())) void shell.openExternal(contents.getURL())
    },
    async edit(change: BrowserEdit): Promise<void> {
      if (change.type === 'bookmark') {
        data.toggleBookmark(change.url, change.title)
        const icon = [...pages.values()].find((page) => page.icon && page.view.webContents.getURL() === change.url)?.icon
        if (icon) data.setIcon(change.url, icon)
      }
      else if (change.type === 'rename') data.rename(change.url, change.title)
      else if (change.type === 'engine') data.setEngine(change.engine)
      else if (change.type === 'home') data.setHome(change.url)
      else if (change.type === 'downloadsDir') {
        const host = window()
        const picked = host ? await dialog.showOpenDialog(host, { properties: ['openDirectory', 'createDirectory'] }) : undefined
        if (picked && !picked.canceled && picked.filePaths[0]) data.setFolder(picked.filePaths[0])
      } else if (change.type === 'auth') {
        const page = pages.get(change.tab)
        if (!page?.login) return
        if (change.cancel) page.login()
        else page.login(change.user, change.password)
        page.login = undefined
        page.auth = ''
        push(change.tab)
      }
      else if (change.type === 'forget') data.forget(change.url)
      else if (change.type === 'clearHistory') data.clearHistory()
      else if (change.type === 'clearDownloads') data.clearDownloads()
      else if (change.type === 'clearSiteData') {
        const own = setup()
        await own.clearStorageData()
        await own.clearCache()
      } else if (change.type === 'cancel') active.get(change.id)?.cancel()
      else if (change.type === 'reveal') {
        // файл только показывается в папке: запускать скачанное из приложения нельзя
        const path = data.pathOf(change.id)
        if (path) shell.showItemInFolder(path)
      }
      changed()
    }
  }
}
