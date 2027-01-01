import { useEffect, useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { FadeText } from '@/shared/ui/fade-text'
import { ChevronDownIcon, ChevronUpIcon, CloseIcon, VideoIcon } from '@/shared/ui/icons'
import { Picker } from '@/shared/ui/picker'
import { Skeleton } from '@/shared/ui/skeleton'
import type { PlaylistChange, PlaylistItem } from '@shared/types'

type Change = PlaylistChange extends infer C ? (C extends unknown ? Omit<C, 'accountId' | 'id'> : never) : never

/** Видео внутри плейлиста. Каждое действие сразу уходит на YouTube. */
export function PlaylistItems({ accountId, id }: { accountId: string; id: string }) {
  const { pack } = useI18n()
  const [items, setItems] = useState<PlaylistItem[]>([])
  const [next, setNext] = useState('')
  const [pages, setPages] = useState(0)
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState('')
  const [mine, setMine] = useState<{ id: string; title: string }[]>([])
  const [dragged, setDragged] = useState<string | null>(null)

  const explain = (error: unknown) => {
    const text = String(error)
    if (text.includes('quotaExceeded')) return pack.editQuota
    if (text.includes('manualSortRequired')) return pack.playlistManualSort
    return `${pack.editFailed} (${/video\/failed (\w+)/.exec(text)?.[1] ?? text.slice(-80)})`
  }

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch (error) {
      setMessage(explain(error))
    } finally {
      setBusy(false)
    }
  }

  /** Заново читает первые count страниц: после изменений номера следующих страниц сдвигаются. */
  const read = async (count: number) => {
    const all: PlaylistItem[] = []
    let page = ''
    let done = 0
    do {
      const result = await window.appApi.playlistItems({ accountId, id, page })
      all.push(...result.items)
      page = result.next
      done++
    } while (page && done < count)
    setItems(all)
    setNext(page)
    setPages(done)
  }

  useEffect(() => {
    void run(() => read(1))
    void window.appApi.channelList({ accountId, kind: 'videos', mode: 'cached' }).then((result) => setMine(result.items), () => {})
  }, [accountId, id])

  const more = () => run(async () => {
    const result = await window.appApi.playlistItems({ accountId, id, page: next })
    setItems((list) => [...list, ...result.items])
    setNext(result.next)
    setPages((count) => count + 1)
  })

  const change = (request: Change) => window.appApi.changePlaylist({ accountId, id, ...request } as PlaylistChange)

  const add = (videoId: string) => run(async () => {
    const itemId = await change({ action: 'add', videoId })
    const video = mine.find((item) => item.id === videoId)
    // новое видео встаёт в конец; если конец ещё не загружен, список перечитывается
    if (next) await read(pages)
    else setItems((list) => [...list, { ...video, id: itemId, videoId, title: video?.title ?? videoId }])
    setMessage(pack.playlistAdded)
  })

  const remove = (item: PlaylistItem) => run(async () => {
    await change({ action: 'remove', itemId: item.id })
    if (next) await read(pages)
    else setItems((list) => list.filter((other) => other.id !== item.id))
  })

  const move = (itemId: string, position: number) => {
    const from = items.findIndex((item) => item.id === itemId)
    const item = items[from]
    if (!item || position === from || position < 0 || position >= items.length || busy) return
    const before = items
    const after = items.filter((other) => other !== item)
    after.splice(position, 0, item)
    // порядок меняется сразу, при отказе возвращается прежний
    setItems(after)
    void run(async () => {
      try {
        await change({ action: 'move', itemId, videoId: item.videoId, position })
      } catch (error) {
        setItems(before)
        throw error
      }
    })
  }

  const free = mine.filter((video) => !items.some((item) => item.videoId === video.id))

  return (
    <section className="playlist-items flex flex-col gap-2" aria-label={pack.channelVideos} aria-busy={busy}>
      <div className="flex"><Picker label={pack.playlistAdd} placeholder={pack.playlistAdd} disabled={busy || !free.length} value="" onChange={(videoId) => void add(videoId)} items={free.map((video) => ({ value: video.id, label: video.title }))} /></div>
      <ul className="flex flex-col gap-1">
        {items.map((item, index) => (
          <li
            key={item.id}
            className="playlist-item"
            data-dragged={dragged === item.id ? '' : undefined}
            draggable={!busy}
            onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; setDragged(item.id) }}
            onDragEnd={() => setDragged(null)}
            onDragOver={(event) => { if (dragged) event.preventDefault() }}
            onDrop={(event) => { event.preventDefault(); if (dragged) move(dragged, index); setDragged(null) }}
          >
            <span className="playlist-cover">{item.thumb ? <img src={item.thumb} alt="" draggable={false} /> : <VideoIcon />}</span>
            <FadeText>{item.title}</FadeText>
            <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label={`${pack.playlistUp}: ${item.title}`} disabled={busy || !index} onClick={() => move(item.id, index - 1)}><ChevronUpIcon /></Button>
            <Button variant="ghost" size="icon-sm" aria-label={`${pack.playlistDown}: ${item.title}`} disabled={busy || index === items.length - 1} onClick={() => move(item.id, index + 1)}><ChevronDownIcon /></Button>
            <Button variant="ghost" size="icon-sm" aria-label={`${pack.playlistRemove}: ${item.title}`} title={pack.playlistRemove} disabled={busy} onClick={() => void remove(item)}><CloseIcon /></Button>
          </li>
        ))}
        {busy && !items.length && [0, 1, 2].map((n) => <li key={n} aria-hidden="true"><Skeleton className="h-10" /></li>)}
      </ul>
      <p role="status" className="select-text break-all">{message || (!busy && !items.length ? pack.channelEmpty : '')}</p>
      {next && <Button variant="outline" size="sm" className="self-center" disabled={busy} onClick={() => void more()}>{pack.channelMore}</Button>}
    </section>
  )
}
