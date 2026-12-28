import { create } from 'zustand'
import { SIDEBAR_MAX, SIDEBAR_MIN, SIDEBAR_WIDTH_DEFAULT } from '@/widgets/chrome/sidebar-layout'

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

const OPEN_KEY = 'tpl.layout.rightOpen'
const WIDTH_KEY = 'tpl.layout.rightWidth'

export const RIGHT_MIN = SIDEBAR_MIN
export const RIGHT_MAX = SIDEBAR_MAX

export const useRightPanel = create<{
  open: boolean
  width: number
  toggle: () => void
  setWidth: (width: number) => void
}>((set, get) => ({
  open: localStorage.getItem(OPEN_KEY) === '1',
  width: Number(localStorage.getItem(WIDTH_KEY)) || SIDEBAR_WIDTH_DEFAULT,
  toggle: () => {
    set({ open: !get().open })
    localStorage.setItem(OPEN_KEY, get().open ? '1' : '0')
  },
  setWidth: (width) => {
    set({ width: Math.min(RIGHT_MAX, Math.max(RIGHT_MIN, Math.round(width))) })
    localStorage.setItem(WIDTH_KEY, String(get().width))
  }
}))
