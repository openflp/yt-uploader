import { useEffect, useState } from 'react'
import { useI18n } from '@/shared/i18n'

export interface PaletteItem { id: string; title: string; kind: string; open: () => void }

/** Видео и плейлисты активного аккаунта из того же кэша, что и sidebar. */
export function useChannelItems(active: boolean): PaletteItem[] {
  const { pack } = useI18n()
  const [items, setItems] = useState<PaletteItem[]>([])

  useEffect(() => {
    if (!active) return
    let stale = false
    void (async () => {
      const account = (await window.appApi.accounts()).find((a) => a.active)
      if (!account) return setItems([])
      const lists = await Promise.all((['videos', 'playlists'] as const).map(async (kind) => {
        const page = await window.appApi.channelList({ accountId: account.id, kind, mode: 'cached' })
        const type = kind === 'videos' ? 'video' : 'playlist'
        return page.items.map((item) => ({
          id: item.id,
          title: item.title,
          kind: kind === 'videos' ? pack.uiVideo : pack.channelPlaylists,
          open: () => { window.dispatchEvent(new CustomEvent('yt-open-item', { detail: { kind: type, ...item } })) }
        }))
      }))
      if (!stale) setItems(lists.flat())
    })().catch(() => {})
    return () => { stale = true }
  }, [active, pack])

  return items
}
