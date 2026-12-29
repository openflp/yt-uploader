/** Чистые правила загрузки: общие для main, renderer и тестов. */
export type Shape = 'wide' | 'shorts' | 'other' | 'unknown'
export type JobState = 'queued' | 'uploading' | 'extras' | 'paused' | 'done' | 'failed' | 'cancelled'
export type JobAction = 'pause' | 'resume' | 'cancel' | 'retry' | 'remove'

export const SHORTS_MAX_SECONDS = 180
export const DESCRIPTION_MAX_BYTES = 5000

/** Shorts: вертикальное или квадратное видео не длиннее трёх минут. */
export function shapeOf(width: number, height: number, seconds: number): Shape {
  if (!width || !height || !Number.isFinite(seconds) || seconds <= 0) return 'unknown'
  if (height >= width) return seconds <= SHORTS_MAX_SECONDS ? 'shorts' : 'other'
  return Math.abs(width / height - 16 / 9) < 0.02 ? 'wide' : 'other'
}

/** Текст из TXT для поля описания; null, если YouTube его не примет. */
export function descriptionFromText(text: string): string | null {
  const value = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  return value.includes('\0') || /[<>]/.test(value) || new TextEncoder().encode(value).length > DESCRIPTION_MAX_BYTES ? null : value
}

/** То, что видит renderer: без путей, токенов и адресов сессий. */
export interface JobView {
  id: string
  title: string
  fileName: string
  state: JobState
  progress: number
  videoId?: string
  /** Код причины: у failed, а у queued — почему ждём повтора. */
  error?: string
  /** Что не добавилось после загрузки видео. */
  missed: string[]
}

export interface QueueSnapshot {
  jobs: JobView[]
  quota: { uploads: number; uploadsLimit: number; units: number; unitsLimit: number }
}
