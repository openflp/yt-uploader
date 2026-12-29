import { open, stat } from 'node:fs/promises'
import type { UploadMeta } from '@shared/types'

const START = 'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status'
export const CHUNK = 8 * 1024 * 1024 // должен быть кратен 256 КиБ

interface Job {
  file: string
  meta: UploadMeta
  token: () => Promise<string>
  onProgress: (fraction: number) => void
  signal: AbortSignal
  /** Адрес прерванной сессии: продолжаем её, а не создаём новое видео. */
  session?: string | null
  onSession?: (url: string) => void | Promise<void>
  request?: typeof fetch
}

const fail = async (response: Response): Promise<never> => {
  const data = (await response.json().catch(() => ({}))) as { error?: { errors?: { reason?: string }[] } }
  throw new Error(`upload/failed ${data.error?.errors?.[0]?.reason ?? response.status}`)
}

const received = (response: Response): number => {
  const end = /-(\d+)$/.exec(response.headers.get('range') ?? '')?.[1]
  return end ? Number(end) + 1 : 0
}

/** Возобновляемая загрузка по частям; возвращает id видео. */
export async function uploadVideo({ file, meta, token, onProgress, signal, session: saved, onSession, request = fetch }: Job): Promise<string> {
  const { size } = await stat(file)
  if (!size) throw new Error('upload/empty')
  let access = await token()
  let session = saved ?? null
  let offset = 0
  if (session) {
    // сколько уже принято; 200 значит, что видео создано, а ответ до нас не дошёл
    const check = await request(session, { method: 'PUT', signal, redirect: 'manual', headers: { authorization: `Bearer ${access}`, 'content-range': `bytes */${size}` } })
    if (check.status === 404 || check.status === 410) throw new Error('upload/session-expired')
    if (check.status === 308) offset = received(check)
    else if (!check.ok) return fail(check)
    else return ((await check.json()) as { id: string }).id
    onProgress(offset / size)
  } else {
    const start = await request(START, {
      method: 'POST',
      signal,
      headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json', 'x-upload-content-length': String(size), 'x-upload-content-type': 'video/*' },
      body: JSON.stringify({
        snippet: { title: meta.title, description: meta.description, tags: meta.tags },
        status: { privacyStatus: meta.privacy, selfDeclaredMadeForKids: meta.forKids, ...(meta.publishAt && { publishAt: meta.publishAt }) }
      })
    })
    const location = start.headers.get('location')
    if (!start.ok || !location?.startsWith('https://www.googleapis.com/')) return fail(start)
    session = location
    await onSession?.(session)
  }

  const handle = await open(file, 'r')
  try {
    const buffer = Buffer.alloc(Math.min(CHUNK, size))
    let refreshed = false
    while (offset < size) {
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset)
      if (!bytesRead) throw new Error('upload/file-changed')
      const response = await request(session, {
        method: 'PUT',
        signal,
        redirect: 'manual',
        headers: { authorization: `Bearer ${access}`, 'content-range': `bytes ${offset}-${offset + bytesRead - 1}/${size}` },
        body: new Uint8Array(buffer.subarray(0, bytesRead))
      })
      if (response.status === 401 && !refreshed) {
        access = await token()
        refreshed = true
        continue
      }
      if (response.status === 308) {
        const next = received(response)
        if (next <= offset) throw new Error('upload/failed stalled')
        offset = next
        refreshed = false
        onProgress(offset / size)
        continue
      }
      if (!response.ok) return fail(response)
      onProgress(1)
      return ((await response.json()) as { id: string }).id
    }
    throw new Error('upload/failed incomplete')
  } finally {
    await handle.close()
  }
}
