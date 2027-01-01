import { readFile, stat } from 'node:fs/promises'
import type { UploadRequest } from '@shared/types'

const API = 'https://www.googleapis.com/youtube/v3'
const UPLOAD = 'https://www.googleapis.com/upload/youtube/v3'

export async function listPlaylists(token: string): Promise<{ id: string; title: string }[]> {
  const response = await fetch(`${API}/playlists?part=snippet&mine=true&maxResults=50`, { headers: { authorization: `Bearer ${token}` } })
  if (!response.ok) throw new Error('upload/playlists')
  const data = (await response.json()) as { items?: { id: string; snippet: { title: string } }[] }
  return (data.items ?? []).map((item) => ({ id: item.id, title: item.snippet.title }))
}

const small = async (file: string, limit: number) => {
  if ((await stat(file)).size > limit) throw new Error('too big')
  return readFile(file)
}

export type Extra = 'thumbnail' | 'playlist' | 'captions'

export function extrasOf({ playlistId, files }: UploadRequest): Extra[] {
  return [files.thumbnail && 'thumbnail', playlistId && 'playlist', files.captions && 'captions'].filter(Boolean) as Extra[]
}

/** Одно дополнение к загруженному видео. Ошибка здесь видео не отменяет. */
export async function applyExtra(kind: Extra, videoId: string, { playlistId, captionLang, files }: UploadRequest, token: string, signal: AbortSignal, shrink?: (file: string) => Uint8Array): Promise<void> {
  const post = async (url: string, type: string, body: BodyInit) => {
    const response = await fetch(url, { method: 'POST', signal, headers: { authorization: `Bearer ${token}`, 'content-type': type }, body })
    if (!response.ok) throw new Error(`upload/extra ${response.status}`)
  }
  if (kind === 'thumbnail') {
    const file = files.thumbnail!
    // YouTube принимает миниатюру до 2 МБ: картинку крупнее пережимаем в JPEG
    const big = shrink && (await stat(file)).size > 2 * 1024 * 1024
    const type = !big && /\.png$/i.test(file) ? 'image/png' : 'image/jpeg'
    await post(`${UPLOAD}/thumbnails/set?uploadType=media&videoId=${videoId}`, type, new Uint8Array(big ? shrink(file) : await small(file, 2 * 1024 * 1024)))
  } else if (kind === 'playlist') {
    await post(`${API}/playlistItems?part=snippet`, 'application/json', JSON.stringify({ snippet: { playlistId, resourceId: { kind: 'youtube#video', videoId } } }))
  } else {
    const edge = `yt-${crypto.randomUUID()}`
    await post(`${UPLOAD}/captions?uploadType=multipart&part=snippet`, `multipart/related; boundary=${edge}`, new Uint8Array(Buffer.concat([
      Buffer.from(`--${edge}\r\ncontent-type: application/json\r\n\r\n${JSON.stringify({ snippet: { videoId, language: captionLang, name: '' } })}\r\n--${edge}\r\ncontent-type: application/octet-stream\r\n\r\n`),
      await small(files.captions!, 10 * 1024 * 1024),
      Buffer.from(`\r\n--${edge}--`)
    ])))
  }
}

/** Ищет на канале только что загруженный файл по точному размеру: проверка перед повторной отправкой. */
export async function findUploaded(size: number, token: string, request: typeof fetch = fetch): Promise<string | null> {
  const get = async <T>(path: string): Promise<T> => {
    const response = await request(`${API}/${path}`, { headers: { authorization: `Bearer ${token}` } })
    if (!response.ok) throw new Error(`upload/check ${response.status}`)
    return (await response.json()) as T
  }
  const channel = await get<{ items?: { contentDetails: { relatedPlaylists: { uploads: string } } }[] }>('channels?part=contentDetails&mine=true')
  const uploads = channel.items?.[0]?.contentDetails.relatedPlaylists.uploads
  if (!uploads) return null
  const recent = await get<{ items?: { contentDetails: { videoId: string } }[] }>(`playlistItems?part=contentDetails&maxResults=50&playlistId=${uploads}`)
  const ids = (recent.items ?? []).map((item) => item.contentDetails.videoId)
  if (!ids.length) return null
  const videos = await get<{ items?: { id: string; fileDetails?: { fileSize?: string } }[] }>(`videos?part=fileDetails&id=${ids.join(',')}`)
  return videos.items?.find((video) => Number(video.fileDetails?.fileSize) === size)?.id ?? null
}
