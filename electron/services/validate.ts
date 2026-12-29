import type { UploadMeta, UploadRequest } from '@shared/types'
import type { LocaleId } from '@shared/i18n'
import type { JobAction } from '@shared/upload'
import { releasePageUrl } from '@shared/update'
import { ISSUES_URL, RELEASES_URL, REPOSITORY_URL, UI_SCALES, type AppSettings } from '@shared/types'

export class InputError extends Error {}

export function assertNone(value: unknown): void {
  if (value !== undefined) throw new InputError('Лишние данные')
}

export function assertBoolean(value: unknown): boolean {
  if (typeof value !== 'boolean') throw new InputError('Некорректное значение')
  return value
}

export function assertLocale(value: unknown): LocaleId {
  if (value !== 'ru' && value !== 'en') throw new InputError('Некорректный язык')
  return value
}

export function assertRepositoryUrl(value: unknown): string {
  if (value !== REPOSITORY_URL) throw new InputError('Некорректная ссылка')
  return REPOSITORY_URL
}

export function assertReleasesUrl(value: unknown): string {
  if (value !== RELEASES_URL) throw new InputError('Некорректная ссылка')
  return RELEASES_URL
}

export function assertReleaseTag(value: unknown): string {
  if (typeof value !== 'string') throw new InputError('Некорректная ссылка')
  const url = releasePageUrl(value)
  if (!url) throw new InputError('Некорректная ссылка')
  return url
}

const ISSUES_PATH = new URL(ISSUES_URL).pathname

export function issueReportUrl(value: unknown, title: string): string {
  const url = new URL(ISSUES_URL)
  const heading = title.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120) || 'Unexpected error'
  url.searchParams.set('title', heading)
  if (typeof value === 'string') {
    const body = value.replace(/\u0000/g, '').trim().slice(0, 3500)
    if (body) url.searchParams.set('body', body)
  } else if (value != null) {
    throw new InputError('Некорректная ссылка')
  }
  if (url.origin !== 'https://github.com' || url.pathname !== ISSUES_PATH) {
    throw new InputError('Некорректная ссылка')
  }
  return url.toString()
}

export function assertCloseConfirm(value: unknown): true {
  if (value !== true) throw new InputError('Некорректное подтверждение')
  return true
}

const APP_FLAGS = ['hardwareAcceleration', 'lowMemory', 'backgroundThrottling', 'efficiencyMode', 'alwaysOnTop', 'restoreBounds'] as const

export function assertAppSettings(value: unknown): Partial<AppSettings> {
  if (!value || typeof value !== 'object') throw new InputError('Некорректные настройки')
  const item = value as Record<string, unknown>
  const next: Partial<AppSettings> = {}
  for (const key of APP_FLAGS) {
    if (!(key in item)) continue
    if (typeof item[key] !== 'boolean') throw new InputError('Некорректные настройки')
    next[key] = item[key]
  }
  if ('theme' in item) {
    if (item.theme !== 'system' && item.theme !== 'light' && item.theme !== 'dark') throw new InputError('Некорректные настройки')
    next.theme = item.theme
  }
  if ('uiScale' in item) {
    if (!UI_SCALES.includes(item.uiScale as number)) throw new InputError('Некорректные настройки')
    next.uiScale = item.uiScale as number
  }
  return next
}

export function assertTextExport(value: unknown): { text: string; name: string } {
  if (!value || typeof value !== 'object') throw new InputError('Некорректный текст')
  const item = value as { text?: unknown; name?: unknown }
  if (typeof item.text !== 'string' || item.text.length === 0 || item.text.length > 500_000) {
    throw new InputError('Некорректный текст')
  }
  const raw = typeof item.name === 'string' ? item.name.trim() : ''
  const name = (raw || 'language-pack.json').slice(0, 120)
  if (name.includes('\0') || name.includes('/') || name.includes('\\')) throw new InputError('Некорректное имя файла')
  return { text: item.text, name }
}

export function assertAccountId(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,58}$/.test(value)) throw new Error('Некорректный идентификатор аккаунта')
  return value
}

export function assertJsonPath(value: unknown): string {
  if (typeof value !== 'string' || value.length > 4096 || !/\.json$/i.test(value)) throw new Error('auth/bad-client-file')
  return value
}

export function assertUploadMeta(value: unknown): UploadRequest {
  const v = (value ?? {}) as Partial<UploadMeta>
  const title = typeof v.title === 'string' ? v.title.trim() : ''
  if (!title || title.length > 100 || /[<>]/.test(title) || typeof v.description !== 'string' || Buffer.byteLength(v.description) > 5000 || /[<>]/.test(v.description) ||
    !['private', 'unlisted', 'public'].includes(v.privacy as string) || typeof v.forKids !== 'boolean') throw new Error('upload/bad-meta')
  const { tags, playlistId, captionLang, files } = v as Partial<UploadRequest>
  const path = (p: unknown, ext: RegExp) => typeof p === 'string' && p.length < 4096 && ext.test(p)
  if (!Array.isArray(tags) || !tags.every((t) => typeof t === 'string') || tags.join(',').length > 500 ||
    typeof playlistId !== 'string' || !/^[\w-]{0,64}$/.test(playlistId) || !['ru', 'en'].includes(captionLang as string) ||
    !path(files?.video, /\.(mp4|mov|mkv|webm|avi)$/i) || (files!.thumbnail !== null && !path(files!.thumbnail, /\.(jpe?g|png)$/i)) ||
    (files!.captions !== null && !path(files!.captions, /\.(srt|vtt)$/i))) throw new Error('upload/bad-meta')
  const { publishAt } = v as Partial<UploadMeta>
  if (typeof publishAt !== 'string' || (publishAt && (v.privacy !== 'private' || publishAt.length > 30 || !(Date.parse(publishAt) > Date.now())))) throw new Error('upload/bad-schedule')
  return { publishAt, accountId: assertAccountId(v.accountId), title, description: v.description, privacy: v.privacy!, forKids: v.forKids, tags, playlistId, captionLang: captionLang!, files: files! }
}

export function assertUploadBatch(value: unknown): UploadRequest[] {
  if (!Array.isArray(value) || !value.length || value.length > 50) throw new InputError('upload/bad-meta')
  return value.map(assertUploadMeta)
}

export function assertJobAction(value: unknown): { id: string; action: JobAction } {
  const { id, action } = (value ?? {}) as { id?: unknown; action?: unknown }
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id) || !['pause', 'resume', 'cancel', 'retry', 'remove'].includes(action as string)) throw new InputError('Некорректное значение')
  return { id, action: action as JobAction }
}
