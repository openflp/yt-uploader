import { create } from 'zustand'
import { SIDEBAR_MAX, SIDEBAR_MIN, SIDEBAR_WIDTH_DEFAULT } from '@/shared/lib/sidebar-layout'

const OPEN_KEY = 'tpl.layout.rightOpen'
const WIDTH_KEY = 'tpl.layout.rightWidth'

export const RIGHT_MIN = SIDEBAR_MIN
export const RIGHT_MAX = SIDEBAR_MAX

export const useRightPanel = create<{
  open: boolean
  width: number
  toggle: () => void
  show: () => void
  setWidth: (width: number) => void
}>((set, get) => ({
  open: localStorage.getItem(OPEN_KEY) === '1',
  width: Number(localStorage.getItem(WIDTH_KEY)) || SIDEBAR_WIDTH_DEFAULT,
  toggle: () => {
    set({ open: !get().open })
    localStorage.setItem(OPEN_KEY, get().open ? '1' : '0')
  },
  show: () => {
    if (!get().open) get().toggle()
  },
  setWidth: (width) => {
    set({ width: Math.min(RIGHT_MAX, Math.max(RIGHT_MIN, Math.round(width))) })
    localStorage.setItem(WIDTH_KEY, String(get().width))
  }
}))
