import { create } from 'zustand'
import type { VideoDetails } from '@shared/types'

/** Поля формы: теги одной строкой, пока их печатают. */
export type EditForm = Omit<VideoDetails, 'tags'> & { tags: string }

/** У плейлиста только общие поля. */
type SharedKeys = 'id' | 'title' | 'description' | 'privacy'
export type AnyForm = Pick<EditForm, SharedKeys> & Partial<Omit<EditForm, SharedKeys>>

export interface Edit {
  kind: 'video' | 'playlist'
  accountId: string
  /** Пусто у ещё не созданного плейлиста. */
  itemId: string
  /** Название и обложка из списка: видны, пока грузятся данные. */
  title: string
  thumb?: string
  /** Как на YouTube и как в форме; до загрузки пусто. */
  saved?: AnyForm
  form?: AnyForm
}

export const isDirty = (edit: Edit | undefined): boolean => Boolean(edit?.form) && JSON.stringify(edit!.form) !== JSON.stringify(edit!.saved)

/** Открытые редакторы видео и плейлистов, по одному на вкладку. */
export const useEdits = create<{
  edits: Record<number, Edit>
  open: (tab: number, edit: Edit) => void
  patch: (tab: number, patch: Partial<Edit>) => void
  change: (tab: number, patch: Partial<EditForm>) => void
  drop: (tab: number) => void
}>((set) => {
  // вкладку могли закрыть, пока шёл запрос: тогда менять нечего
  const update = (tab: number, fn: (edit: Edit) => Edit) =>
    set((state) => (state.edits[tab] ? { edits: { ...state.edits, [tab]: fn(state.edits[tab]) } } : state))
  return {
    edits: {},
    open: (tab, edit) => set((state) => ({ edits: { ...state.edits, [tab]: edit } })),
    patch: (tab, patch) => update(tab, (edit) => ({ ...edit, ...patch })),
    change: (tab, patch) => update(tab, (edit) => (edit.form ? { ...edit, form: { ...edit.form, ...patch } } : edit)),
    drop: (tab) => set((state) => ({ edits: Object.fromEntries(Object.entries(state.edits).filter(([key]) => Number(key) !== tab)) }))
  }
})

export const hasUnsavedEdits = (): boolean => Object.values(useEdits.getState().edits).some(isDirty)
