import { create } from 'zustand'

/** Что открыто во вкладке. Название переводится при показе. */
export type TabKind = 'new' | 'upload'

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
  setKind: (id: number, kind: TabKind) => void
  /** Переставляет вкладку на место другой. */
  move: (id: number, targetId: number) => void
}

/** Соседняя вкладка: справа, а с края слева. `skip` — те, что уже закрываются. */
export function neighborOf(tabs: Tab[], id: number, skip: ReadonlySet<number> = new Set()): Tab | undefined {
  const index = tabs.findIndex((tab) => tab.id === id)
  if (index < 0) return undefined
  const free = (tab: Tab) => !skip.has(tab.id)
  return tabs.slice(index + 1).find(free) ?? tabs.slice(0, index).reverse().find(free)
}

let seq = 1

export const useTabs = create<TabsState>((set) => ({
  tabs: [{ id: seq, kind: 'new' }],
  activeId: seq,
  open: (kind) =>
    set((state) => {
      const tab = { id: ++seq, kind }
      return { tabs: [...state.tabs, tab], activeId: tab.id }
    }),
  close: (id) =>
    set((state) => {
      if (state.tabs.length === 1 || !state.tabs.some((tab) => tab.id === id)) return state
      const tabs = state.tabs.filter((tab) => tab.id !== id)
      // закрыли активную: переходим на соседнюю
      const activeId = state.activeId === id ? neighborOf(state.tabs, id)!.id : state.activeId
      return { tabs, activeId }
    }),
  setKind: (id, kind) => set((state) => ({ tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, kind } : tab)) })),
  select: (id) => set((state) => (state.tabs.some((tab) => tab.id === id) ? { activeId: id } : state)),
  move: (id, targetId) =>
    set((state) => {
      const from = state.tabs.findIndex((tab) => tab.id === id)
      const to = state.tabs.findIndex((tab) => tab.id === targetId)
      if (from < 0 || to < 0 || from === to) return state
      const tabs = [...state.tabs]
      tabs.splice(to, 0, ...tabs.splice(from, 1))
      return { tabs }
    })
}))
