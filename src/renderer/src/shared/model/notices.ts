import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Notice = { id: number; kind: string; text: string; time: number; read: boolean }

export const useNotices = create<{
  items: Notice[]
  push: (kind: string, text: string) => void
  markRead: () => void
  remove: (id: number) => void
  clear: () => void
}>()(persist((set) => ({
  items: [],
  push: (kind, text) => set((s) => ({ items: [{ id: Math.max(0, ...s.items.map((n) => n.id)) + 1, kind, text, time: Date.now(), read: false }, ...s.items].slice(0, 50) })),
  markRead: () => set((s) => ({ items: s.items.map((n) => ({ ...n, read: true })) })),
  remove: (id) => set((s) => ({ items: s.items.filter((n) => n.id !== id) })),
  clear: () => set({ items: [] })
}), {
  name: 'yt.notices',
  // чужое или повреждённое содержимое localStorage не должно ронять колокольчик
  merge: (saved, current) => {
    const items = (saved as { items?: unknown } | undefined)?.items
    const valid = (n: Partial<Notice>) => Number.isFinite(n?.id) && typeof n.text === 'string' && Number.isFinite(n.time)
    return { ...current, items: Array.isArray(items) ? (items as Notice[]).filter(valid).slice(0, 50) : [] }
  }
}))
