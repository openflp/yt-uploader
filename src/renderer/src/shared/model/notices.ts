import { create } from 'zustand'

type Notice = { id: number; kind: string; text: string; time: number; read: boolean }

let seq = 0

export const useNotices = create<{
  items: Notice[]
  push: (kind: string, text: string) => void
  markRead: () => void
  remove: (id: number) => void
  clear: () => void
}>((set) => ({
  items: [],
  push: (kind, text) => set((s) => ({ items: [{ id: ++seq, kind, text, time: Date.now(), read: false }, ...s.items].slice(0, 50) })),
  markRead: () => set((s) => ({ items: s.items.map((n) => ({ ...n, read: true })) })),
  remove: (id) => set((s) => ({ items: s.items.filter((n) => n.id !== id) })),
  clear: () => set({ items: [] })
}))
