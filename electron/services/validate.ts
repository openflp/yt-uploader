import type { LocaleId } from '@shared/i18n'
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
