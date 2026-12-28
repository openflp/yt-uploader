// @/shared/lib/platform.ts
type Platform = NodeJS.Platform

const platform: Platform =
  (typeof window !== 'undefined' ? window.appApi?.platform : undefined) ?? 'win32'

export const isMac = platform === 'darwin'
