/** Вкладка «Браузер»: то, чем обмениваются интерфейс и main. */
export interface BrowserBounds { x: number; y: number; width: number; height: number; radius?: number }

export interface PageState { tab: number; url: string; title: string; loading: boolean; canGoBack: boolean; canGoForward: boolean; error: string; zoom: number; found: string; icon: string; auth: string }

export interface Mark { url: string; title: string; icon?: string }
export interface Visit extends Mark { at: number }
export interface Download { id: string; name: string; url: string; received: number; total: number; state: 'progress' | 'done' | 'cancelled' | 'failed' }

export interface BrowserData { bookmarks: Mark[]; history: Visit[]; downloads: Download[]; engine?: SearchEngine; home?: string }

export const SEARCH_ENGINES = {
  google: 'https://www.google.com/search?q=',
  duckduckgo: 'https://duckduckgo.com/?q=',
  yandex: 'https://yandex.ru/search/?text=',
  bing: 'https://www.bing.com/search?q='
} as const
export type SearchEngine = keyof typeof SEARCH_ENGINES

export type BrowserAction = 'back' | 'forward' | 'reload' | 'stop' | 'external' | 'zoomIn' | 'zoomOut' | 'zoomReset' | 'print'

export type BrowserEdit =
  | { type: 'bookmark'; url: string; title: string }
  | { type: 'forget'; url: string }
  | { type: 'rename'; url: string; title: string }
  | { type: 'engine'; engine: SearchEngine }
  | { type: 'home'; url: string }
  | { type: 'downloadsDir' }
  | { type: 'auth'; tab: number; user: string; password: string; cancel: boolean }
  | { type: 'clearHistory' | 'clearDownloads' | 'clearSiteData' }
  | { type: 'cancel' | 'reveal'; id: string }

export type BrowserCommand =
  | { type: 'open'; url: string }
  | { type: 'key'; key: 'newTab' | 'closeTab' | 'nextTab' | 'prevTab' | 'address' | 'bookmark' | 'history' | 'downloads' | 'find' }
