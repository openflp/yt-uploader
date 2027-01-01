import { create } from 'zustand'
import type { Shape } from '@shared/upload'

export const MAX_FILES = 50

export interface DraftFile {
  id: string
  file: File
  title: string
  shape: Shape
  /** Пустое значение: берётся из настроек папки. */
  description: string
  tags: string
  privacy: string
  thumbnail: File | null
  captions: File | null
  captionLang: string
  /** Только для аудио: картинка кадра. */
  cover: File | null
}

export interface Shared { description: string; tags: string; privacy: string; forKids: boolean; playlistId: string; publishAt: string; cover: File | null; template: string; descriptionTemplate: string }

/** Незагруженные файлы одной вкладки. selected === null: открыты настройки папки. */
export interface Draft { n: number; files: DraftFile[]; selected: string | null; shared: Shared; busy: boolean; message: string; abort?: AbortController }

const SHARED: Shared = { description: '', tags: '', privacy: 'private', forKids: false, playlistId: '', publishAt: '', cover: null, template: '', descriptionTemplate: '' }
let seq = 0

export const useDrafts = create<{
  drafts: Record<number, Draft>
  add: (tab: number, files: Pick<DraftFile, 'file' | 'title' | 'shape' | 'cover'>[], defaults?: Partial<Shared>) => void
  patch: (tab: number, patch: Partial<Draft>) => void
  patchFile: (tab: number, id: string, patch: Partial<DraftFile>) => void
  remove: (tab: number, ids: string[]) => void
  drop: (tab: number) => void
}>((set) => {
  // вкладку могли закрыть, пока шла асинхронная работа: тогда менять нечего
  const change = (tab: number, fn: (draft: Draft) => Draft) =>
    set((state) => (state.drafts[tab] ? { drafts: { ...state.drafts, [tab]: fn(state.drafts[tab]) } } : state))
  return {
    drafts: {},
    add: (tab, files, defaults) =>
      set((state) => {
        const old = state.drafts[tab]
        const draft = old?.files.length ? old : { n: ++seq, files: [], selected: null, shared: { ...SHARED, ...defaults }, busy: false, message: old?.message ?? '' }
        const added = files.map((f) => ({ ...f, id: crypto.randomUUID(), description: '', tags: '', privacy: '', thumbnail: null, captions: null, captionLang: 'ru' }))
        const all = [...draft.files, ...added].slice(0, MAX_FILES)
        return { drafts: { ...state.drafts, [tab]: { ...draft, files: all, selected: draft.files.length ? draft.selected : (all[0]?.id ?? null) } } }
      }),
    patch: (tab, patch) => change(tab, (d) => ({ ...d, ...patch })),
    patchFile: (tab, id, patch) => change(tab, (d) => ({ ...d, files: d.files.map((f) => (f.id === id ? { ...f, ...patch } : f)) })),
    remove: (tab, ids) =>
      change(tab, (d) => {
        const files = d.files.filter((f) => !ids.includes(f.id))
        const selected = d.selected && ids.includes(d.selected) ? (files[0]?.id ?? null) : d.selected
        return { ...d, files, selected }
      }),
    drop: (tab) => set((state) => (state.drafts[tab]?.abort?.abort(), { drafts: Object.fromEntries(Object.entries(state.drafts).filter(([key]) => Number(key) !== tab)) }))
  }
})
