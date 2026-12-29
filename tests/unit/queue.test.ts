import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createQueue } from '../../electron/services/queue'
import { createQuota, pacificDay } from '../../electron/services/quota'
import { uploadVideo } from '../../electron/services/youtube-upload'
import { descriptionFromText, shapeOf } from '../../shared/upload'
import type { UploadRequest } from '../../shared/types'

const dir = () => mkdtempSync(join(tmpdir(), 'q-'))
const memorySecrets = () => {
  const map = new Map<string, string>()
  return { map, set: async (k: string, v: string) => (map.set(k, v), 'disk' as const), get: async (k: string) => map.get(k) ?? null, delete: (k: string) => void map.delete(k) }
}
const video = (folder: string, n: number): UploadRequest => {
  const file = join(folder, `v${n}.mp4`)
  writeFileSync(file, Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from(`ftypisom-${n}`)]))
  return { accountId: 'UC1', title: `v${n}`, description: '', privacy: 'private', forKids: false, tags: [], playlistId: '', captionLang: 'ru', publishAt: '', files: { video: file, thumbnail: null, captions: null } }
}
type Upload = typeof uploadVideo
const make = (folder: string, upload: Upload, more: Partial<Parameters<typeof createQueue>[0]> = {}) => {
  const queue = createQueue({
    file: join(folder, 'queue.json'), secrets: memorySecrets() as never, quota: createQuota(join(folder, 'quota.json')),
    token: async () => 'a', upload, extra: async () => {}, find: async () => null, onChange: () => {}, delay: () => 5, ...more
  })
  queue.start()
  return queue
}
const done = (queue: ReturnType<typeof make>, count: number) => vi.waitFor(() => expect(queue.snapshot().jobs.filter((j) => j.state === 'done')).toHaveLength(count))

describe('очередь', () => {
  it('пять файлов переживают закрытие посередине без дублей', async () => {
    const folder = dir()
    const secrets = memorySecrets()
    const created: string[] = []
    const sessions: (string | null)[] = []
    // третий файл: сессия открыта, приложение «закрылось»
    const first: Upload = async ({ meta, session, onSession }) => {
      sessions.push(session ?? null)
      await onSession?.(`https://www.googleapis.com/s/${meta.title}`)
      if (meta.title === 'v3') return new Promise<string>(() => {})
      created.push(meta.title)
      return `id-${meta.title}`
    }
    const before = make(folder, first, { secrets: secrets as never })
    await before.add([1, 2, 3, 4, 5].map((n) => video(folder, n)))
    await vi.waitFor(() => expect(sessions).toHaveLength(3))
    await done(before, 2)

    const second: Upload = async ({ meta, session, onSession }) => {
      if (meta.title === 'v3') expect(session).toBe('https://www.googleapis.com/s/v3')
      else await onSession?.(`https://www.googleapis.com/s/${meta.title}`)
      created.push(meta.title)
      return `id-${meta.title}`
    }
    const after = make(folder, second, { secrets: secrets as never })
    await done(after, 5)
    expect(created).toEqual(['v1', 'v2', 'v3', 'v4', 'v5'])
  })

  it('без адреса сессии сначала ищет видео на канале', async () => {
    const folder = dir()
    const hang: Upload = async ({ onSession }) => {
      await onSession?.('https://www.googleapis.com/s/1')
      return new Promise<string>(() => {})
    }
    const before = make(folder, hang)
    await before.add([video(folder, 1)])
    await vi.waitFor(() => expect(JSON.parse(readFileSync(join(folder, 'queue.json'), 'utf8')).jobs[0].started).toBe(true))

    const upload = vi.fn<Upload>()
    const after = make(folder, upload, { find: async () => 'found' })
    await done(after, 1)
    expect(upload).not.toHaveBeenCalled()
    expect(after.snapshot().jobs[0]!.videoId).toBe('found')
  })

  it('повторяет после обрыва сети, но не после отказа API; не берёт дубли и не-видео', async () => {
    const folder = dir()
    let calls = 0
    const upload: Upload = async ({ meta }) => {
      if (meta.title === 'v2') throw new Error('upload/failed quotaExceeded')
      if (!calls++) throw new TypeError('fetch failed')
      return 'ok'
    }
    const queue = make(folder, upload)
    const text = video(folder, 3)
    writeFileSync(text.files.video, 'просто текст')
    const rejected = await queue.add([video(folder, 1), video(folder, 2), video(folder, 1), text])
    expect(rejected.map((r) => r.reason)).toEqual(['upload/duplicate', 'upload/not-video'])
    await done(queue, 1)
    await vi.waitFor(() => expect(queue.snapshot().jobs[1]).toMatchObject({ state: 'failed', error: 'quotaExceeded' }))
  })

  it('пауза прерывает, продолжение догружает, выход из аккаунта удаляет задания', async () => {
    const folder = dir()
    let calls = 0
    const upload: Upload = ({ signal }) => (calls++ ? Promise.resolve('ok') : new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))))
    const queue = make(folder, upload)
    await queue.add([video(folder, 1)])
    const { id } = queue.snapshot().jobs[0]!
    await vi.waitFor(() => expect(calls).toBe(1))
    queue.act(id, 'pause')
    expect(queue.snapshot().jobs[0]!.state).toBe('paused')
    queue.act(id, 'resume')
    await done(queue, 1)
    queue.removeAccount('UC1')
    expect(queue.snapshot().jobs).toEqual([])
  })
})

describe('правила', () => {
  it('формат кадра', () => {
    expect(shapeOf(1920, 1080, 600)).toBe('wide')
    expect(shapeOf(1080, 1920, 60)).toBe('shorts')
    expect(shapeOf(1080, 1920, 181)).toBe('other')
    expect(shapeOf(640, 480, 10)).toBe('other')
    expect(shapeOf(0, 0, NaN)).toBe('unknown')
  })
  it('текст для описания', () => {
    expect(descriptionFromText('\uFEFFа\r\nб')).toBe('а\nб')
    expect(descriptionFromText('<b>')).toBeNull()
    expect(descriptionFromText('я'.repeat(2501))).toBeNull()
  })
  it('квота обнуляется в полночь по Тихому океану', () => {
    let now = Date.parse('2026-12-29T07:59:00Z')
    const quota = createQuota(join(dir(), 'quota.json'), () => now)
    quota.spend('uploads')
    expect(quota.snapshot().uploads).toBe(1)
    now += 120_000
    expect(quota.snapshot().uploads).toBe(0)
    expect(pacificDay(now)).toBe('2026-12-29')
  })
})
