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

/** Обложка, плейлист, субтитры. Видео уже загружено, поэтому ошибка здесь его не отменяет. */
export async function applyExtras(videoId: string, { playlistId, captionLang, files }: UploadRequest, token: string): Promise<string[]> {
  const failed: string[] = []
  const post = async (name: string, url: string, type: string, body: () => Promise<BodyInit> | BodyInit) => {
    try {
      const response = await fetch(url, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': type }, body: await body() })
      if (!response.ok) failed.push(name)
    } catch {
      failed.push(name)
    }
  }
  const { thumbnail, captions } = files
  if (thumbnail) await post('thumbnail', `${UPLOAD}/thumbnails/set?uploadType=media&videoId=${videoId}`, /\.png$/i.test(thumbnail) ? 'image/png' : 'image/jpeg', async () => new Uint8Array(await small(thumbnail, 2 * 1024 * 1024)))
  if (playlistId) await post('playlist', `${API}/playlistItems?part=snippet`, 'application/json', () => JSON.stringify({ snippet: { playlistId, resourceId: { kind: 'youtube#video', videoId } } }))
  if (captions) {
    const edge = `yt-${crypto.randomUUID()}`
    await post('captions', `${UPLOAD}/captions?uploadType=multipart&part=snippet`, `multipart/related; boundary=${edge}`, async () => new Uint8Array(Buffer.concat([
      Buffer.from(`--${edge}\r\ncontent-type: application/json\r\n\r\n${JSON.stringify({ snippet: { videoId, language: captionLang, name: '' } })}\r\n--${edge}\r\ncontent-type: application/octet-stream\r\n\r\n`),
      await small(captions, 10 * 1024 * 1024),
      Buffer.from(`\r\n--${edge}--`)
    ])))
  }
  return failed
}
