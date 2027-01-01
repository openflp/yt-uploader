import { useEffect, useRef, useState } from 'react'
import type { ChannelKind, ChannelPage, ChannelRequest } from '@shared/types'
import { useEdits } from '@/features/edit'
import { useTabs } from '@/features/tabs'
import { useI18n } from '@/shared/i18n'
import { AxisScroll } from '@/shared/ui/axis-scroll'
import { Button } from '@/shared/ui/button'
import { FadeText } from '@/shared/ui/fade-text'
import { BulkIcon, PlaylistIcon, PlusIcon, RefreshIcon, VideoIcon } from '@/shared/ui/icons'
import { Skeleton } from '@/shared/ui/skeleton'
import { Cover } from './cover'
import { Folder } from './folder'
import { openBulk, openEdit, openNewPlaylist } from './open-edit'

// ответ из сети или кэша бывает мгновенным: без паузы обновление незаметно
const MIN_REFRESH_MS = 500

/** Папка канала. Список запрашивается при первом раскрытии, чтобы не тратить квоту зря. */
function ChannelFolder({ accountId, kind, open, onToggle, onChange }: { accountId: string; kind: ChannelKind; open: boolean; onToggle: () => void; onChange: (state: string) => void }) {
  const { pack } = useI18n()
  const [page, setPage] = useState<ChannelPage>({ items: [], hasMore: false })
  const [status, setStatus] = useState<'idle' | 'ready' | 'busy' | 'failed'>('idle')
  const request = useRef(0)
  const activeId = useTabs((state) => state.activeId)
  const current = useEdits((state) => state.edits[activeId]?.itemId)
  const [mode, setMode] = useState<ChannelRequest['mode']>('cached')

  const load = async (mode: ChannelRequest['mode']) => {
    // ответ на прошлый запрос не должен затереть новый
    const id = ++request.current
    setStatus('busy')
    setMode(mode)
    const pause = mode === 'refresh' ? new Promise((resolve) => setTimeout(resolve, MIN_REFRESH_MS)) : undefined
    try {
      const next = await window.appApi.channelList({ accountId, kind, mode }).finally(() => pause)
      if (id !== request.current) return
      setPage(next)
      setStatus('ready')
    } catch {
      if (id !== request.current) return
      setStatus('failed')
    }
  }

  useEffect(() => { if (open && status === 'idle') void load('cached') }, [open])

  // что-то изменили в редакторе: берём список из кэша main заново
  useEffect(() => {
    if (status === 'idle') return
    const reload = () => void load('cached')
    window.addEventListener('yt-channel-changed', reload)
    return () => window.removeEventListener('yt-channel-changed', reload)
  }, [accountId, status])

  const name = kind === 'videos' ? pack.channelVideos : pack.channelPlaylists
  const type = kind === 'videos' ? 'video' : 'playlist'
  const create = () => openNewPlaylist(accountId)
  const busy = status === 'busy'
  const refreshing = busy && mode === 'refresh'
  // заглушки: первая загрузка и обновление вместо списка, «Показать ещё» под ним
  const replaced = refreshing || (busy && !page.items.length)
  const pending = replaced || (busy && mode === 'more')
  const placeholders = replaced ? Math.min(Math.max(page.items.length, 3), 8) : 3
  useEffect(() => onChange(`${open}:${page.items.length}:${status}:${pending}`), [open, page, status, pending])

  return (
    <li aria-busy={busy}>
      <Folder
        name={name}
        count={page.items.length}
        open={open}
        onToggle={onToggle}
        action={<>
          {kind === 'videos' && <button type="button" className="draft-action" aria-label={pack.bulkTitle} title={pack.bulkTitle} onClick={() => openBulk(accountId)}><BulkIcon /></button>}
          <button type="button" className="draft-action" aria-label={`${pack.channelRefresh}: ${name}`} title={pack.channelRefresh} data-busy={refreshing ? '' : undefined} disabled={busy} onClick={() => { if (!open) onToggle(); void load('refresh') }}><RefreshIcon className={refreshing ? 'animate-spin motion-reduce:animate-none' : undefined} /></button>
        </>}
      >
        <ul>
          {kind === 'playlists' && (
            <li className="draft-row media-row">
              <button type="button" className="video-row" onClick={create}>
                <Cover><PlusIcon /></Cover>
                <FadeText>{pack.playlistNew}</FadeText>
              </button>
            </li>
          )}
          {!replaced && page.items.map((item) => (
            <li key={item.id} className="draft-row media-row" data-selected={current === item.id ? '' : undefined}>
              <button type="button" className="video-row" title={item.title} onClick={() => openEdit({ kind: type, accountId, itemId: item.id, title: item.title, thumb: item.thumb })}>
                <Cover src={item.thumb}>{kind === 'videos' ? <VideoIcon /> : <PlaylistIcon />}</Cover>
                <FadeText>{item.title}</FadeText>
              </button>
            </li>
          ))}
          {pending && Array.from({ length: placeholders }, (_, n) => (
            <li key={`pending-${n}`} className="draft-row media-row gap-2" aria-hidden="true">
              <Skeleton className="h-[25px] w-11 shrink-0" />
              <Skeleton className="h-3 w-3/5" />
            </li>
          ))}
        </ul>
        <p role="status">{status === 'failed' ? pack.channelFailed : status === 'ready' && !page.items.length ? pack.channelEmpty : ''}</p>
        {page.hasMore && !replaced && (
          <div className="channel-more">
            <Button variant="outline" size="sm" disabled={busy} onClick={() => void load('more')}>{pack.channelMore}</Button>
          </div>
        )}
      </Folder>
    </li>
  )
}

export function ChannelList({ accountId }: { accountId: string }) {
  const { pack } = useI18n()
  const [open, setOpen] = useState<Record<ChannelKind, boolean>>({ videos: true, playlists: false })
  const [watch, setWatch] = useState<Partial<Record<ChannelKind, string>>>({})

  return (
    <section className="channel" aria-label={pack.channelTitle}>
      {/* тени и ползунок пересчитываются, когда меняется состав или раскрытие */}
      <AxisScroll className="draft-scroll channel-scroll" shade watch={`${watch.videos}:${watch.playlists}`}>
        {(ref) => (
          <div ref={ref} className="video-list">
            <ul>
              {(['playlists', 'videos'] as const).map((kind) => (
                // другой аккаунт: папка создаётся заново и не показывает чужой список
                <ChannelFolder
                  key={`${accountId}:${kind}`}
                  accountId={accountId}
                  kind={kind}
                  open={open[kind]}
                  onToggle={() => setOpen((value) => ({ ...value, [kind]: !value[kind] }))}
                  onChange={(state) => setWatch((value) => ({ ...value, [kind]: state }))}
                />
              ))}
            </ul>
          </div>
        )}
      </AxisScroll>
    </section>
  )
}
