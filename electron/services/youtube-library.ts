// Видео и плейлисты канала: страницами по 50, с кэшем на диске, чтобы не тратить квоту при каждом запуске.
import { readFileSync } from 'node:fs'
import type { ChannelKind, ChannelPage } from '@shared/types'
import { writeFileAtomic } from './atomic-file'
import { fetchImage } from './remote-image'

const API = 'https://www.googleapis.com/youtube/v3'
// правила YouTube API не разрешают хранить данные дольше 30 дней
const TTL = 30 * 24 * 60 * 60 * 1000
// меняется вместе с составом записи: кэш старого вида загружается заново
const VERSION = 2

interface Entry { v: number; at: number; items: ChannelPage['items']; next: string }
interface Deps {
  file: string
  token: (accountId: string) => Promise<string>
  spend: () => void
  request?: typeof fetch
  now?: () => number
}

export function createChannelLibrary({ file, token, spend, request = fetch, now = Date.now }: Deps) {
  let cache: Record<string, Entry> = {}
  try {
    cache = JSON.parse(readFileSync(file, 'utf8')) as Record<string, Entry>
  } catch {
    // нет файла или он повреждён: загрузим заново
  }
  for (const key of Object.keys(cache)) if (cache[key]!.v !== VERSION || !(now() - cache[key]!.at < TTL)) delete cache[key]
  const save = () => writeFileAtomic(file, JSON.stringify(cache))

  type Item = { id: string; snippet: { title: string; resourceId?: { videoId: string }; thumbnails?: { default?: { url: string } } }; contentDetails?: { relatedPlaylists: { uploads: string } } }
  const get = async (path: string, accountId: string) => {
    const bearer = await token(accountId)
    spend()
    const response = await request(`${API}/${path}`, { headers: { authorization: `Bearer ${bearer}` } })
    if (!response.ok) throw new Error(`channel/http ${response.status}`)
    return (await response.json()) as { items?: Item[]; nextPageToken?: string }
  }

  const fetchPage = async (accountId: string, kind: ChannelKind, page: string) => {
    let path = 'playlists?part=snippet&mine=true'
    if (kind === 'videos') {
      const uploads = (await get('channels?part=contentDetails&mine=true', accountId)).items?.[0]?.contentDetails?.relatedPlaylists.uploads
      if (!uploads) return { items: [], next: '' }
      path = `playlistItems?part=snippet&playlistId=${encodeURIComponent(uploads)}`
    }
    const data = await get(`${path}&maxResults=50${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`, accountId)
    // превью не расходуют квоту; у удалённых и скрытых видео их нет
    const items = await Promise.all((data.items ?? []).map(async ({ id, snippet }) => ({
      id: snippet.resourceId?.videoId ?? id,
      title: snippet.title,
      thumb: await fetchImage(snippet.thumbnails?.default?.url, request)
    })))
    return { items, next: data.nextPageToken ?? '' }
  }

  return {
    async load(accountId: string, kind: ChannelKind, mode: 'cached' | 'refresh' | 'more'): Promise<ChannelPage> {
      const key = `${accountId}:${kind}`
      let entry = cache[key]
      if (!entry || mode === 'refresh') {
        const page = await fetchPage(accountId, kind, '')
        entry = cache[key] = { v: VERSION, at: now(), ...page }
        save()
      } else if (mode === 'more' && entry.next) {
        const page = await fetchPage(accountId, kind, entry.next)
        // возраст кэша считается от первой страницы
        entry = cache[key] = { v: VERSION, at: entry.at, items: [...entry.items, ...page.items], next: page.next }
        save()
      }
      return { items: entry.items, hasMore: Boolean(entry.next) }
    },
    /** Правки сразу видны в списке, без нового запроса. title === null: удалено. */
    edit(accountId: string, kind: ChannelKind, id: string, title: string | null): void {
      const entry = cache[`${accountId}:${kind}`]
      if (!entry) return
      if (title === null) entry.items = entry.items.filter((item) => item.id !== id)
      else if (entry.items.some((item) => item.id === id)) entry.items = entry.items.map((item) => (item.id === id ? { ...item, title } : item))
      // неизвестный id бывает только у только что созданного плейлиста
      else entry.items = [{ id, title }, ...entry.items]
      save()
    },
    /** Выход из аккаунта удаляет и его кэш. */
    forget(accountId: string): void {
      for (const key of Object.keys(cache)) if (key.startsWith(`${accountId}:`)) delete cache[key]
      save()
    }
  }
}
