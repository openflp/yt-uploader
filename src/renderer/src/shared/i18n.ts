import { useSyncExternalStore } from 'react'
import { packFor, translate, type LocaleId, type Pack } from '@shared/i18n'
import { applyLanguagePack, parseLanguagePack, type LanguagePack } from '@shared/language-pack'

const KEY = 'tpl.locale'
const PACKS_KEY = 'tpl.languagePacks'
const MAX_PACKS = 8

export type ActiveLocale = LocaleId | `pack:${string}`

const DEFAULT_LOCALE: LocaleId = 'en'

function installerLocale(): LocaleId | null {
  const value = typeof window === 'undefined' ? null : window.appApi?.installLocale
  return value === 'ru' || value === 'en' ? value : null
}

function readPacks(): LanguagePack[] {
  try {
    const raw = localStorage.getItem(PACKS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    const packs: LanguagePack[] = []
    for (const item of parsed) {
      try {
        packs.push(parseLanguagePack(item))
      } catch {
        /* skip a damaged pack */
      }
    }
    return packs.slice(0, MAX_PACKS)
  } catch {
    return []
  }
}

function readLocale(packs: LanguagePack[]): ActiveLocale {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw === 'en' || raw === 'ru') return raw
    if (raw?.startsWith('pack:') && packs.some((item) => `pack:${item.id}` === raw)) return raw as ActiveLocale
  } catch {
    /* storage can be unavailable */
  }
  // Выбора пользователя ещё нет: язык из установщика, иначе английский.
  return installerLocale() ?? DEFAULT_LOCALE
}

let packs = readPacks()
let current: ActiveLocale = readLocale(packs)

interface LocaleSnap {
  locale: ActiveLocale
  revision: number
}

let snapshot: LocaleSnap = { locale: current, revision: 0 }
const serverSnapshot: LocaleSnap = { locale: DEFAULT_LOCALE, revision: 0 }
const listeners = new Set<() => void>()

function publish(): void {
  snapshot = { locale: current, revision: snapshot.revision + 1 }
  listeners.forEach((listener) => listener())
}

function storePacks(): void {
  try {
    localStorage.setItem(PACKS_KEY, JSON.stringify(packs))
  } catch {
    /* storage can be unavailable */
  }
}

export function languagePacks(): LanguagePack[] {
  return packs
}

export function menuLocaleOf(next: ActiveLocale = current): LocaleId {
  if (next === 'en' || next === 'ru') return next
  const found = packs.find((item) => `pack:${item.id}` === next)
  return found?.base ?? DEFAULT_LOCALE
}

function applyDocument(next: ActiveLocale): void {
  const menu = menuLocaleOf(next)
  const lang = next === 'ru' || next === 'en' ? next : next.slice(5)
  document.documentElement.lang = lang
  window.dispatchEvent(new CustomEvent('tpl-locale', { detail: menu }))
  void window.appApi?.setLocale(menu)
}

function packForActive(locale: ActiveLocale): Pack {
  if (locale === 'ru' || locale === 'en') return packFor(locale)
  const found = packs.find((item) => `pack:${item.id}` === locale)
  if (!found) return packFor(DEFAULT_LOCALE)
  return applyLanguagePack(found.base, found.strings)
}

export function getPack(): Pack {
  return packForActive(current)
}

export function tr(message: string): string {
  return translate(message, menuLocaleOf(), getPack())
}

function setLocale(next: ActiveLocale): void {
  if (next !== 'ru' && next !== 'en' && !packs.some((item) => `pack:${item.id}` === next)) return
  current = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    /* storage can be unavailable */
  }
  applyDocument(next)
  publish()
}

export function saveLanguagePack(pack: LanguagePack): LanguagePack {
  const clean = parseLanguagePack(pack)
  packs = [clean, ...packs.filter((item) => item.id !== clean.id)].slice(0, MAX_PACKS)
  storePacks()
  publish()
  return clean
}

export function removeLanguagePack(id: string): void {
  packs = packs.filter((item) => item.id !== id)
  storePacks()
  if (current === `pack:${id}`) {
    current = installerLocale() ?? DEFAULT_LOCALE
    try {
      localStorage.setItem(KEY, current)
    } catch {
      /* storage can be unavailable */
    }
    applyDocument(current)
  }
  publish()
}

export function syncLocale(): void {
  applyDocument(current)
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): LocaleSnap {
  return snapshot
}

export function useI18n(): { locale: ActiveLocale; pack: Pack; setLocale: (next: ActiveLocale) => void } {
  const snap = useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot)
  return { locale: snap.locale, pack: packForActive(snap.locale), setLocale }
}

if (typeof document !== 'undefined') document.documentElement.lang = current === 'ru' || current === 'en' ? current : current.slice(5)