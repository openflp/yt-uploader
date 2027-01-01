// Создание, изменение и удаление своего плейлиста. Ошибки в том же виде, что и у видео.
import type { PlaylistChange, PlaylistDetails, PlaylistItemsPage } from '@shared/types'
import { fetchImage } from './remote-image'
import { call } from './youtube-video'

const API = 'https://www.googleapis.com/youtube/v3/playlists'

interface Resource {
  id: string
  snippet: { title: string; description?: string; defaultLanguage?: string }
  status: { privacyStatus: PlaylistDetails['privacy'] }
}

async function read(token: string, id: string, request: typeof fetch): Promise<Resource> {
  const response = await call(`${API}?part=snippet,status&id=${encodeURIComponent(id)}`, token, request)
  const item = ((await response.json()) as { items?: Resource[] }).items?.[0]
  if (!item) throw new Error('video/not-found')
  return item
}

export async function getPlaylist(token: string, id: string, request: typeof fetch = fetch): Promise<PlaylistDetails> {
  const { snippet, status } = await read(token, id, request)
  return { id, title: snippet.title, description: snippet.description ?? '', privacy: status.privacyStatus }
}

/** Возвращает id. playlists.update стирает пропущенные поля, поэтому язык берём из текущей записи. */
export async function savePlaylist(token: string, { id, title, description, privacy }: PlaylistDetails, request: typeof fetch = fetch): Promise<string> {
  const defaultLanguage = id ? (await read(token, id, request)).snippet.defaultLanguage : undefined
  const response = await call(`${API}?part=snippet,status`, token, request, {
    method: id ? 'PUT' : 'POST',
    body: JSON.stringify({ id: id || undefined, snippet: { title, description, defaultLanguage }, status: { privacyStatus: privacy } })
  })
  return ((await response.json()) as { id: string }).id
}

export async function deletePlaylist(token: string, id: string, request: typeof fetch = fetch): Promise<void> {
  await call(`${API}?id=${encodeURIComponent(id)}`, token, request, { method: 'DELETE' })
}

const ITEMS = 'https://www.googleapis.com/youtube/v3/playlistItems'

interface ItemResource { id: string; snippet: { title: string; resourceId: { videoId: string }; thumbnails?: { default?: { url: string } } } }

export async function listItems(token: string, playlistId: string, page: string, request: typeof fetch = fetch): Promise<PlaylistItemsPage> {
  const query = `part=snippet&maxResults=50&playlistId=${encodeURIComponent(playlistId)}${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`
  const data = (await (await call(`${ITEMS}?${query}`, token, request)).json()) as { items?: ItemResource[]; nextPageToken?: string }
  const items = await Promise.all((data.items ?? []).map(async ({ id, snippet }) => ({
    id,
    videoId: snippet.resourceId.videoId,
    title: snippet.title,
    thumb: await fetchImage(snippet.thumbnails?.default?.url, request)
  })))
  return { items, next: data.nextPageToken ?? '' }
}

/** Добавляет, переставляет или убирает одно видео; возвращает id записи в плейлисте. */
export async function changeItems(token: string, change: PlaylistChange, request: typeof fetch = fetch): Promise<string> {
  if (change.action === 'remove') {
    await call(`${ITEMS}?id=${encodeURIComponent(change.itemId)}`, token, request, { method: 'DELETE' })
    return change.itemId
  }
  const move = change.action === 'move' ? change : undefined
  const response = await call(`${ITEMS}?part=snippet`, token, request, {
    method: move ? 'PUT' : 'POST',
    body: JSON.stringify({ id: move?.itemId, snippet: { playlistId: change.id, resourceId: { kind: 'youtube#video', videoId: change.videoId }, position: move?.position } })
  })
  return ((await response.json()) as { id: string }).id
}
