import { create } from 'zustand'

/** Что открыто во вкладке. Название переводится при показе. */
export type TabKind = 'home'

export interface Tab {
  id: number
  kind: TabKind
}

interface TabsState {
  tabs: Tab[]
  activeId: number
  open: (kind: TabKind) => void
  /** Последняя вкладка не закрывается: окно без страницы не нужно. */
  close: (id: number) => void
  select: (id: number) => void
}

let seq = 1

export const useTabs = create<TabsState>((set) => ({
  tabs: [{ id: seq, kind: 'home' }],
  activeId: seq,
  open: (kind) =>
    set((state) => {
      const tab = { id: ++seq, kind }
      return { tabs: [...state.tabs, tab], activeId: tab.id }
    }),
  close: (id) =>
    set((state) => {
      const index = state.tabs.findIndex((tab) => tab.id === id)
      if (index < 0 || state.tabs.length === 1) return state
      const tabs = state.tabs.filter((tab) => tab.id !== id)
      // закрыли активную: переходим на соседнюю справа, а с края — слева
      const activeId = state.activeId === id ? tabs[Math.min(index, tabs.length - 1)]!.id : state.activeId
      return { tabs, activeId }
    }),
  select: (id) => set((state) => (state.tabs.some((tab) => tab.id === id) ? { activeId: id } : state))
}))
