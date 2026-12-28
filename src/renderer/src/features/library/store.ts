import { create } from 'zustand'

export type MediaKind = 'Видео' | 'Аудио' | 'Shorts'
export type Video = { id: string; title: string; kind: MediaKind }

const KEY = 'tpl.library'

function read(): Video[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(items) ? (items as Video[]) : []
  } catch {
    return []
  }
}

function write(videos: Video[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(videos))
  } catch {
    /* хранилище может быть недоступно */
  }
}

export const useLibrary = create<{
  videos: Video[]
  selected: string | null
  add: (video: Omit<Video, 'id'>) => void
  remove: (id: string) => void
  select: (id: string | null) => void
}>((set, get) => ({
  videos: read(),
  selected: null,
  add: (video) => {
    const item = { ...video, id: crypto.randomUUID() }
    set({ videos: [item, ...get().videos], selected: item.id })
    write(get().videos)
  },
  remove: (id) => {
    set({ videos: get().videos.filter((v) => v.id !== id), selected: get().selected === id ? null : get().selected })
    write(get().videos)
  },
  select: (selected) => set({ selected })
}))
