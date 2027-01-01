import { create } from 'zustand'
import type { BrowserData, PageState } from '@shared/browser'

interface BrowserStore {
  pages: Record<number, PageState>
  data: BrowserData
  drop: (tab: number) => void
}

export const useBrowser = create<BrowserStore>((set) => ({
  pages: {},
  data: { bookmarks: [], history: [], downloads: [] },
  drop: (tab) =>
    set((state) => {
      const { [tab]: _, ...pages } = state.pages
      return { pages }
    })
}))

/** Новая вкладка браузера, при необходимости сразу с адресом. Открывает её app: вкладки — другой слайс. */
export function openBrowser(url?: string): void {
  window.dispatchEvent(new CustomEvent('yt-open-browser', { detail: url }))
}
