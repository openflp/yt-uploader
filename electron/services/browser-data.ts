import { existsSync, readFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { SEARCH_ENGINES, type BrowserData, type Download, type Mark, type SearchEngine, type Visit } from '@shared/browser'
import { writeFileAtomic } from './atomic-file'

const HISTORY_LIMIT = 1000
const DOWNLOAD_LIMIT = 100

export const isWebUrl = (url: string): boolean => /^https?:\/\//i.test(url)

/** Что набрано в адресной строке: адрес открывается, остальное уходит в поиск. */
export function toAddress(input: string, engine: SearchEngine = 'google'): string | null {
  const text = input.trim()
  if (!text) return null
  const host = /^(localhost|(\d{1,3}\.){3}\d{1,3}|[^\s/?#:@]+\.[a-z\u0430-\u044f]{2,})(:\d{1,5})?([/?#]\S*)?$/i
  const candidate = isWebUrl(text) ? text : host.test(text) ? `https://${text}` : null
  if (candidate) {
    try {
      return new URL(candidate).href
    } catch {
      /* не разобрался как адрес: ищем */
    }
  }
  return SEARCH_ENGINES[engine] + encodeURIComponent(text)
}

/** Имя файла без путей и без перезаписи уже скачанного. */
export function freeName(dir: string, wanted: string, taken: (path: string) => boolean = existsSync): string {
  const clean = basename(wanted.replace(/\\/g, '/')).replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/^\.+/, '').slice(-200) || 'download'
  const ext = extname(clean)
  const stem = clean.slice(0, clean.length - ext.length)
  let path = join(dir, clean)
  for (let n = 1; taken(path); n += 1) path = join(dir, `${stem} (${n})${ext}`)
  return path
}

/**
 * User-agent как у Chrome на той же версии движка, без имён Electron и приложения: из-за них
 * часть сайтов считает браузер неподдерживаемым. Незнакомая строка остаётся как есть.
 */
export function chromeUserAgent(ua: string): string {
  const parts = /^(Mozilla\/5\.0 \([^)]*\) AppleWebKit\/\S+ \(KHTML, like Gecko\)).*?(Chrome\/\S+).*?(Safari\/\S+)$/.exec(ua)
  return parts ? `${parts[1]} ${parts[2]} ${parts[3]}` : ua
}

type Stored = Download & { path: string }

/** Закладки, история и список загрузок одним файлом в userData. */
export function createBrowserData(file: string, now: () => number = Date.now) {
  let bookmarks: Mark[] = []
  let history: Visit[] = []
  let downloads: Stored[] = []
  let engine: SearchEngine = 'google'
  let home = ''
  let folder = ''
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { bookmarks?: Mark[]; history?: Visit[]; downloads?: Stored[]; engine?: string; home?: string; folder?: string }
    if (typeof raw.home === 'string' && isWebUrl(raw.home)) home = raw.home
    if (typeof raw.folder === 'string') folder = raw.folder
    if (raw.engine && Object.hasOwn(SEARCH_ENGINES, raw.engine)) engine = raw.engine as SearchEngine
    const mark = (item: Mark) => typeof item?.url === 'string' && isWebUrl(item.url) && typeof item.title === 'string' && (item.icon === undefined || String(item.icon).startsWith('data:image/'))
    bookmarks = (raw.bookmarks ?? []).filter(mark)
    history = (raw.history ?? []).filter(mark).slice(0, HISTORY_LIMIT)
    // незаконченная загрузка не переживает перезапуск
    downloads = (raw.downloads ?? []).map((d) => ({ ...d, state: d.state === 'progress' ? 'failed' : d.state }))
  } catch {
    /* файла нет или он повреждён: начинаем с пустого */
  }
  const save = () => writeFileAtomic(file, JSON.stringify({ bookmarks, history, downloads, engine, home, folder }))

  return {
    snapshot: (): BrowserData => ({ bookmarks, history, downloads: downloads.map(({ path: _, ...item }) => item), engine, home }),
    folder: (): string => folder,
    setFolder(next: string): void {
      folder = next
      save()
    },
    setHome(url: string): void {
      home = isWebUrl(url) ? url : ''
      save()
    },
    engine: (): SearchEngine => engine,
    setEngine(next: SearchEngine): void {
      engine = next
      save()
    },
    setIcon(url: string, icon: string): boolean {
      const found = bookmarks.find((item) => item.url === url)
      if (!found || !icon.startsWith('data:image/') || found.icon === icon) return false
      found.icon = icon
      save()
      return true
    },
    rename(url: string, title: string): void {
      bookmarks = bookmarks.map((item) => (item.url === url ? { ...item, title: title.trim() || item.title } : item))
      save()
    },
    visit(url: string, title: string): void {
      if (!isWebUrl(url)) return
      const last = history[0]
      // перезагрузка не плодит записи
      if (last?.url === url) history[0] = { url, title: title || last.title, at: now() }
      else history = [{ url, title, at: now() }, ...history].slice(0, HISTORY_LIMIT)
      save()
    },
    retitle(url: string, title: string): void {
      const found = history.find((item) => item.url === url)
      if (!found || found.title === title) return
      found.title = title
      save()
    },
    toggleBookmark(url: string, title: string): void {
      if (!isWebUrl(url)) return
      bookmarks = bookmarks.some((item) => item.url === url) ? bookmarks.filter((item) => item.url !== url) : [{ url, title }, ...bookmarks]
      save()
    },
    forget(url: string): void {
      history = history.filter((item) => item.url !== url)
      save()
    },
    clearHistory(): void {
      history = []
      save()
    },
    /** Убирает из списка законченные; сами файлы остаются. */
    clearDownloads(): void {
      downloads = downloads.filter((item) => item.state === 'progress')
      save()
    },
    download(item: Stored): void {
      const index = downloads.findIndex((other) => other.id === item.id)
      if (index < 0) downloads = [item, ...downloads].slice(0, DOWNLOAD_LIMIT)
      else downloads[index] = item
      // прогресс идёт часто: на диск пишутся только начало и итог
      if (index < 0 || item.state !== 'progress') save()
    },
    pathOf: (id: string): string | undefined => downloads.find((item) => item.id === id)?.path
  }
}
