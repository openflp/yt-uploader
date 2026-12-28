import { useSyncExternalStore } from 'react'
import { isMac } from '@/shared/lib/platform'

export const SHORTCUTS = [
  { id: 'new', def: 'Ctrl+N' },
  { id: 'palette', def: 'Ctrl+K' },
  { id: 'settings', def: 'Ctrl+,' },
  { id: 'sidebar', def: 'Ctrl+B' },
  { id: 'quit', def: 'Ctrl+Q' },
  { id: 'onTop', def: 'Ctrl+Shift+T' },
  { id: 'fullscreen', def: 'F11' },
  { id: 'zoomIn', def: 'Ctrl+=' },
  { id: 'zoomOut', def: 'Ctrl+-' },
  { id: 'zoomReset', def: 'Ctrl+0' },
  { id: 'reload', def: 'Ctrl+R' },
  { id: 'helpShortcuts', def: 'F1' }
] as const

export type ShortcutId = (typeof SHORTCUTS)[number]['id']

function sameChord(left: string, right: string): boolean {
  if (left === right) return true
  const pair = (chord: string) => {
    if (chord === 'Ctrl++' || chord === 'Ctrl+=') return 'plus'
    if (chord === 'Ctrl+Shift++' || chord === 'Ctrl+Shift+=') return 'plus-shift'
    return ''
  }
  const kind = pair(left)
  return kind !== '' && kind === pair(right)
}

/** Стандартные сочетания: их знают все, и переназначение ломает привычное поведение. В настройках не показываются. */
const FIXED: ReadonlySet<ShortcutId> = new Set<ShortcutId>([
  'new', 'quit', 'settings', 'reload', 'fullscreen', 'zoomIn', 'zoomOut', 'zoomReset', 'helpShortcuts'
])

export const EDITABLE_SHORTCUTS = SHORTCUTS.filter((item) => !FIXED.has(item.id))

// Заняты стандартными командами и полями ввода, хотя и не все есть в списке выше.
const SYSTEM_CHORDS = ['Ctrl+A', 'Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+Z', 'Ctrl+Y', 'Ctrl+Shift+Z', 'Ctrl+F', 'Ctrl++', 'Ctrl+Shift+=', 'Ctrl+Shift++', 'Alt+F4']

/** Это сочетание нельзя назначить своей команде. */
export function isReservedChord(chord: string): boolean {
  if (!chord) return false
  // без Ctrl и Alt клавиша нужна для набора текста и навигации; исключение — F1–F12
  if (!/(^|\+)(Ctrl|Alt)\+/.test(chord) && !/^(Shift\+)?F([1-9]|1[0-2])$/.test(chord)) return true
  if (SYSTEM_CHORDS.includes(chord)) return true
  return SHORTCUTS.some((item) => FIXED.has(item.id) && sameChord(item.def, chord))
}

/** Из сохранённых настроек убирает то, что раньше разрешалось переназначить, а теперь нет. */
function allowedShortcuts(saved: Prefs['shortcuts']): Prefs['shortcuts'] {
  return Object.fromEntries(
    EDITABLE_SHORTCUTS.flatMap((item) => {
      const chord = saved[item.id]
      return typeof chord === 'string' && !isReservedChord(chord) ? [[item.id, chord]] : []
    })
  )
}

interface Prefs {
  checkUpdates: boolean
  shortcuts: Partial<Record<ShortcutId, string>>
}

const KEY = 'tpl.preferences'

const listeners = new Set<() => void>()

function empty(): Prefs {
  return { checkUpdates: false, shortcuts: {} }
}

function read(): Prefs {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw) as Partial<Prefs>
    return {
      checkUpdates: parsed.checkUpdates === true,
      shortcuts: parsed.shortcuts && typeof parsed.shortcuts === 'object' ? allowedShortcuts(parsed.shortcuts) : {}
    }
  } catch {
    return empty()
  }
}

let current = read()

function write(next: Prefs): void {
  current = next
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    /* storage can be unavailable */
  }
  listeners.forEach((listener) => listener())
}

function getPrefs(): Prefs {
  return current
}

function subscribePrefs(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribePrefs, getPrefs, getPrefs)
}

export function shortcutOf(id: ShortcutId): string {
  if (Object.prototype.hasOwnProperty.call(current.shortcuts, id)) return current.shortcuts[id] ?? ''
  return SHORTCUTS.find((item) => item.id === id)?.def ?? ''
}

export function useShortcut(id: ShortcutId): string {
  usePrefs()
  return shortcutOf(id)
}

// Знаки препинания называем по физической клавише (как на US-раскладке): на ru клавиша «,» даёт «б», а «.» стоит на «/».
const PUNCTUATION: Record<string, string> = {
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Minus: '-',
  Equal: '=',
  Backquote: '`'
}

// Буква/цифра берётся из event.key, пока это ASCII (учитывает Dvorak/AZERTY).
// На не-латинской раскладке (ru) и при Option на macOS event.key даёт другой символ,
// тогда используем физический код клавиши.
function keyName(event: KeyboardEvent): string {
  if (/^[a-z0-9]$/i.test(event.key)) return event.key.toUpperCase()
  if (/^Key[A-Z]$/.test(event.code)) return event.code.slice(3)
  if (/^Digit[0-9]$/.test(event.code)) return event.code.slice(5)
  const punctuation = PUNCTUATION[event.code]
  if (punctuation) return punctuation
  if (event.key === ' ') return 'Space'
  return event.key.length === 1 ? event.key.toUpperCase() : event.key
}

// «Ctrl» в хордах = основной модификатор платформы: Cmd на macOS, Ctrl в остальных.
export function chordFromEvent(event: KeyboardEvent): string {
  if (event.key === 'Escape') return ''
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return ''
  // физический Ctrl на macOS — это emacs-привязки в полях ввода, не шорткат приложения
  if (isMac && event.ctrlKey && !event.metaKey) return ''
  const parts: string[] = []
  if (isMac ? event.metaKey : event.ctrlKey) parts.push('Ctrl')
  if (event.altKey) parts.push('Alt')
  if (event.shiftKey) parts.push('Shift')
  parts.push(keyName(event))
  return parts.join('+')
}

export function shortcutMatches(id: ShortcutId, event: KeyboardEvent): boolean {
  const chord = shortcutOf(id)
  if (!chord) return false
  const pressed = chordFromEvent(event)
  // «Увеличить»: клавиша «=» с Shift и без, а также «+» на цифровом блоке.
  if (id === 'zoomIn' && chord === 'Ctrl+=') return pressed === chord || pressed === 'Ctrl+Shift+=' || pressed === 'Ctrl++'
  return pressed === chord
}

const MAC_KEYS: Record<string, string> = {
  Delete: '⌦',
  Backspace: '⌫',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Tab: '⇥',
  Enter: '↩'
}

const ARROW_KEYS: Record<string, string> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→'
}

/** Для показа пользователю: на macOS ⌥⇧⌘K, иначе как есть. */
export function formatChord(chord: string): string {
  if (!chord) return chord
  const parts = chord.split('+')
  const key = parts.pop() ?? ''
  if (!isMac) return [...parts, ARROW_KEYS[key] ?? key].join('+')
  return `${parts.includes('Alt') ? '⌥' : ''}${parts.includes('Shift') ? '⇧' : ''}${parts.includes('Ctrl') ? '⌘' : ''}${MAC_KEYS[key] ?? key}`
}

/** Для aria-keyshortcuts. */
export function ariaChord(chord: string): string {
  return chord
    .split('+')
    .map((part) => (part === 'Ctrl' ? (isMac ? 'Meta' : 'Control') : part))
    .join('+')
}

/** Другие команды, у которых уже стоит это сочетание (включая «+» и «=»). */
export function shortcutConflicts(id: ShortcutId, chord: string): ShortcutId[] {
  if (!chord) return []
  return SHORTCUTS.filter((item) => item.id !== id && sameChord(shortcutOf(item.id), chord)).map((item) => item.id)
}

export function setShortcut(id: ShortcutId, chord: string): void {
  if (FIXED.has(id) || isReservedChord(chord)) return
  const shortcuts = { ...current.shortcuts }
  for (const item of SHORTCUTS) {
    if (item.id !== id && sameChord(shortcutOf(item.id), chord)) shortcuts[item.id] = ''
  }
  const def = SHORTCUTS.find((item) => item.id === id)?.def ?? ''
  if (chord === def) delete shortcuts[id]
  else shortcuts[id] = chord
  write({ ...current, shortcuts })
}

export function resetShortcuts(): void {
  write({ ...current, shortcuts: {} })
}

export function setCheckUpdates(on: boolean): void {
  write({ ...current, checkUpdates: on })
}
