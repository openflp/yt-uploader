import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { open, stat } from 'node:fs/promises'
import { basename } from 'node:path'
import type { UploadRequest } from '@shared/types'
import type { JobAction, JobState, QueueSnapshot } from '@shared/upload'
import { writeFileAtomic } from './atomic-file'
import { COST, type createQuota } from './quota'
import type { createSecretStore } from './secrets'
import { extrasOf, type Extra } from './youtube-extras'
import type { uploadVideo } from './youtube-upload'

export interface Job {
  id: string
  request: UploadRequest
  size: number
  mtime: number
  fingerprint: string
  state: JobState
  progress: number
  /** Сессия могла быть открыта: без адреса сначала проверяем канал. */
  started: boolean
  videoId?: string
  applied: Extra[]
  missed: Extra[]
  error?: string
}

interface Deps {
  file: string
  secrets: ReturnType<typeof createSecretStore>
  quota: ReturnType<typeof createQuota>
  token: (accountId: string) => Promise<string>
  upload: typeof uploadVideo
  extra: (kind: Extra, videoId: string, request: UploadRequest, token: string, signal: AbortSignal) => Promise<void>
  find: (size: number, token: string) => Promise<string | null>
  onChange: () => void
  onError?: (error: unknown) => void
  delay?: (attempt: number) => number
}

const SIGNATURES: [number, string][] = [[4, '66747970'], [4, '6d6f6f76'], [4, '6d646174'], [4, '77696465'], [0, '1a45dfa3'], [8, '41564920']]
const SAMPLE = 1024 * 1024

/** Тип по содержимому и отпечаток (размер, начало и конец) для защиты от дублей. */
export async function inspectVideo(file: string): Promise<{ size: number; mtime: number; fingerprint: string }> {
  const info = await stat(file)
  if (!info.isFile() || !info.size) throw new Error('upload/empty')
  const handle = await open(file, 'r')
  try {
    const head = Buffer.alloc(Math.min(SAMPLE, info.size))
    await handle.read(head, 0, head.length, 0)
    if (!SIGNATURES.some(([at, hex]) => head.subarray(at, at + 4).toString('hex') === hex)) throw new Error('upload/not-video')
    const tail = Buffer.alloc(head.length)
    await handle.read(tail, 0, tail.length, info.size - tail.length)
    return { size: info.size, mtime: info.mtimeMs, fingerprint: createHash('sha256').update(`${info.size}`).update(head).update(tail).digest('hex') }
  } finally {
    await handle.close()
  }
}

const codeOf = (error: unknown): string => {
  const [, code, reason] = /((?:upload|auth)\/[a-z-]+)(?: (\w+))?/.exec(String(error)) ?? []
  if (code) return reason ?? code
  if ((error as NodeJS.ErrnoException)?.syscall) return 'upload/file-missing'
  // fetch сообщает об обрыве сети через TypeError; прочее повторять бессмысленно
  return error instanceof TypeError ? 'network' : 'unknown'
}
/** Стоит ли повторить самим: сеть, перегрузка и сбои сервера. */
const transient = (code: string): boolean => code === 'network' || /^(429|5\d\d|backendError|internalError|rateLimitExceeded|userRateLimitExceeded|stalled)$/.test(code)

/** Очередь принадлежит main: одна загрузка за раз, на диск после каждого перехода. */
export function createQueue({ file, secrets, quota, token, upload, extra, find, onChange, onError, delay = (n) => Math.min(60_000, 2000 * 2 ** n) }: Deps) {
  let jobs: Job[] = []
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as { version: number; jobs: Job[] }
    if (saved.version === 1 && Array.isArray(saved.jobs)) jobs = saved.jobs
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      onError?.(error)
      // повреждённый файл сохраняем рядом, чтобы не затереть историю загрузок
      try { writeFileAtomic(`${file}.bad`, readFileSync(file)) } catch { /* читать нечего */ }
    }
  }
  // приложение закрыли посередине: продолжаем с того же места
  for (const job of jobs) if (job.state === 'uploading' || job.state === 'extras') job.state = 'queued'

  let started = false
  let current: { job: Job; abort: AbortController } | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let attempt = 0

  const save = () => {
    writeFileAtomic(file, JSON.stringify({ version: 1, jobs }))
    onChange()
  }
  const sessionKey = (job: Job) => `session_${job.id}`

  async function process(job: Job, signal: AbortSignal): Promise<void> {
    const { request } = job
    const access = () => token(request.accountId)
    if (!job.videoId) {
      job.state = 'uploading'
      save()
      const info = await stat(request.files.video)
      if (info.size !== job.size || info.mtimeMs !== job.mtime) throw new Error('upload/file-changed')
      let session = await secrets.get(sessionKey(job))
      // исход прошлой попытки неизвестен (адрес сессии потерян): сначала смотрим на канал
      const lookup = async () => {
        quota.spend('units', 3 * COST.list)
        return find(job.size, await access())
      }
      let id = !session && job.started ? await lookup() : null
      const send = () => upload({
        file: request.files.video,
        meta: request,
        token: access,
        signal,
        session,
        onSession: async (url) => {
          quota.spend('uploads')
          await secrets.set(sessionKey(job), url)
          job.started = true
          save()
        },
        onProgress: (fraction) => {
          attempt = 0
          job.progress = fraction
          save()
        }
      })
      if (!id) {
        if (!session && !quota.canUpload()) throw new Error('upload/quota-local')
        try {
          id = await send()
        } catch (error) {
          if (codeOf(error) !== 'upload/session-expired') throw error
          id = await lookup()
          if (!id) {
            secrets.delete(sessionKey(job))
            session = null
            job.started = false
            job.progress = 0
            id = await send()
          }
        }
      }
      signal.throwIfAborted()
      job.videoId = id
      job.progress = 1
      secrets.delete(sessionKey(job))
    }
    job.state = 'extras'
    save()
    for (const kind of extrasOf(request)) {
      if (job.applied.includes(kind) || job.missed.includes(kind)) continue
      signal.throwIfAborted()
      const bearer = await access()
      try {
        quota.spend('units', COST[kind])
        await extra(kind, job.videoId, request, bearer, signal)
        job.applied.push(kind)
      } catch (error) {
        signal.throwIfAborted()
        onError?.(error)
        job.missed.push(kind)
      }
      save()
    }
    signal.throwIfAborted()
    job.state = 'done'
    delete job.error
    save()
  }

  async function pump(): Promise<void> {
    if (!started || current || timer) return
    const job = jobs.find((item) => item.state === 'queued')
    if (!job) return
    const abort = new AbortController()
    current = { job, abort }
    try {
      await process(job, abort.signal)
      attempt = 0
    } catch (error) {
      // пауза и отмена уже выставили состояние сами
      if (!abort.signal.aborted) {
        const code = codeOf(error)
        job.error = code
        if (transient(code)) {
          job.state = 'queued'
          timer = setTimeout(() => {
            timer = undefined
            void pump()
          }, delay(attempt++))
        } else job.state = 'failed'
        onError?.(error)
        save()
      }
    } finally {
      current = null
    }
    void pump()
  }

  const wake = () => {
    clearTimeout(timer)
    timer = undefined
    attempt = 0
    void pump()
  }
  const stop = (job: Job) => {
    if (current?.job === job) current.abort.abort()
    else if (jobs.find((item) => item.state === 'queued') === job) {
      clearTimeout(timer)
      timer = undefined
    }
  }

  return {
    start(): void {
      if (started) return
      started = true
      void pump()
    },
    /** Файлы незавершённых заданий: их нельзя удалять при очистке временных. */
    files: (): Set<string> => new Set(jobs.filter((job) => job.state !== 'done' && job.state !== 'cancelled').map((job) => job.request.files.video)),
    snapshot: (): QueueSnapshot => ({
      quota: quota.snapshot(),
      jobs: jobs.map((job) => ({
        id: job.id,
        title: job.request.title,
        fileName: basename(job.request.files.video),
        state: job.state,
        progress: job.progress,
        videoId: job.videoId,
        error: job.error,
        missed: job.missed
      }))
    }),
    /** Возвращает имена файлов, которые не приняты, с причиной. */
    async add(requests: UploadRequest[]): Promise<{ name: string; reason: string }[]> {
      const rejected: { name: string; reason: string }[] = []
      for (const request of requests) {
        try {
          const info = await inspectVideo(request.files.video)
          const twin = jobs.some((job) => job.fingerprint === info.fingerprint && job.request.accountId === request.accountId && job.state !== 'cancelled')
          if (twin) throw new Error('upload/duplicate')
          jobs.push({ id: randomUUID(), request, ...info, state: 'queued', progress: 0, started: false, applied: [], missed: [] })
          save()
        } catch (error) {
          rejected.push({ name: basename(request.files.video), reason: codeOf(error) })
        }
      }
      void pump()
      return rejected
    },
    act(id: string, action: JobAction): void {
      const job = jobs.find((item) => item.id === id)
      if (!job) return
      const active = ['queued', 'uploading', 'extras'].includes(job.state)
      if (action === 'pause' && active) {
        stop(job)
        job.state = 'paused'
      } else if ((action === 'resume' && job.state === 'paused') || (action === 'retry' && job.state === 'failed')) {
        job.state = 'queued'
        job.missed = []
        delete job.error
      } else if (action === 'cancel' && job.state !== 'done') {
        stop(job)
        job.state = 'cancelled'
        secrets.delete(sessionKey(job))
      } else if (action === 'remove' && ['done', 'failed', 'cancelled'].includes(job.state)) {
        secrets.delete(sessionKey(job))
        jobs = jobs.filter((item) => item !== job)
      } else return
      save()
      wake()
    },
    /** Выход из аккаунта удаляет и его задания. */
    removeAccount(accountId: string): void {
      for (const job of jobs.filter((item) => item.request.accountId === accountId)) {
        stop(job)
        secrets.delete(sessionKey(job))
      }
      jobs = jobs.filter((job) => job.request.accountId !== accountId)
      save()
      wake()
    }
  }
}
