import type { AppApi } from './window'

declare global {
  interface Window {
    appApi: AppApi
  }
}

export {}
