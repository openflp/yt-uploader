import { readFileSync } from 'node:fs'
import { writeFileAtomic } from './atomic-file'

/** Корзины Google по умолчанию: docs/YOUTUBE_API.md. */
export const LIMITS = { uploads: 100, units: 10_000 }
export const COST = { list: 1, update: 50, thumbnail: 50, playlist: 50, captions: 400 }

/** Квота сбрасывается в полночь по тихоокеанскому времени. */
export const pacificDay = (now: number): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(now)

/** Локальный счётчик расхода этого приложения; настоящий остаток Google не сообщает. */
export function createQuota(file: string, now: () => number = Date.now) {
  let state = { day: '', uploads: 0, units: 0 }
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as typeof state
    if (typeof saved.day === 'string' && Number.isFinite(saved.uploads) && Number.isFinite(saved.units)) state = saved
  } catch {
    // нет файла или он повреждён: считаем с нуля
  }
  const today = () => {
    const day = pacificDay(now())
    if (state.day !== day) state = { day, uploads: 0, units: 0 }
    return state
  }
  return {
    snapshot: () => ({ uploads: today().uploads, uploadsLimit: LIMITS.uploads, units: today().units, unitsLimit: LIMITS.units }),
    canUpload: () => today().uploads < LIMITS.uploads,
    spend(kind: 'uploads' | 'units', amount = 1): void {
      today()[kind] += amount
      writeFileAtomic(file, JSON.stringify(state))
    }
  }
}
