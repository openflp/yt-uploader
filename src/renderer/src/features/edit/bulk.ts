import { create } from 'zustand'

/** Вкладка массового редактирования: чей канал и идёт ли запись. */
export interface Bulk { accountId: string; running: boolean }

export const useBulk = create<{ tabs: Record<number, Bulk> }>(() => ({ tabs: {} }))

export const setBulk = (tab: number, bulk: Bulk) => useBulk.setState((state) => ({ tabs: { ...state.tabs, [tab]: bulk } }))
export const dropBulk = (tab: number) => useBulk.setState((state) => ({ tabs: Object.fromEntries(Object.entries(state.tabs).filter(([key]) => Number(key) !== tab)) }))
export const hasRunningBulk = (): boolean => Object.values(useBulk.getState().tabs).some((bulk) => bulk.running)
