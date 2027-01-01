import { useEffect, useRef, useState } from 'react'
import { setBulk, useBulk } from '@/features/edit'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { FadeText } from '@/shared/ui/fade-text'
import { VideoIcon } from '@/shared/ui/icons'
import { Input } from '@/shared/ui/input'
import { Field, PageLayout } from '@/shared/ui/page-layout'
import { Picker } from '@/shared/ui/picker'
import { Progress } from '@/shared/ui/progress'
import { Skeleton } from '@/shared/ui/skeleton'
import type { ChannelPage, ChannelRequest, VideoPatch } from '@shared/types'
import type { QueueSnapshot } from '@shared/upload'

/** Чтение видео и его запись: docs/YOUTUBE_API.md. */
const UNITS_PER_VIDEO = 51

const split = (text: string) => text.split(',').map((tag) => tag.trim()).filter(Boolean)

/** Меняет доступ и теги сразу у нескольких видео, по одному запросу за раз. */
export function BulkEditor({ tabId }: { tabId: number }) {
  const { pack } = useI18n()
  const accountId = useBulk((state) => state.tabs[tabId]?.accountId)
  const [page, setPage] = useState<ChannelPage>({ items: [], hasMore: false })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [privacy, setPrivacy] = useState('keep')
  const [addTags, setAddTags] = useState('')
  const [removeTags, setRemoveTags] = useState('')
  const [quota, setQuota] = useState<QueueSnapshot['quota']>()
  const [results, setResults] = useState<Record<string, string>>({})
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [summary, setSummary] = useState('')
  const [asking, setAsking] = useState(false)
  const stop = useRef(false)

  const readQuota = () => window.appApi.queueList().then((snapshot) => setQuota(snapshot.quota), () => {})

  const load = async (mode: ChannelRequest['mode']) => {
    if (!accountId) return
    setLoading(true)
    try {
      setPage(await window.appApi.channelList({ accountId, kind: 'videos', mode }))
      if (mode === 'more') window.dispatchEvent(new Event('yt-channel-changed'))
    } catch {
      setSummary(pack.channelFailed)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load('cached')
    void readQuota()
    // вкладку закрыли во время записи: следующие запросы не нужны
    stop.current = false
    return () => { stop.current = true }
  }, [accountId])

  if (!accountId) return null
  const running = progress !== null
  const patch = { privacy: privacy === 'keep' ? undefined : (privacy as VideoPatch['privacy']), addTags: split(addTags), removeTags: split(removeTags) }
  const chosen = page.items.filter((item) => selected.has(item.id))
  const cost = chosen.length * UNITS_PER_VIDEO
  const left = quota ? Math.max(quota.unitsLimit - quota.units, 0) : undefined
  const ready = chosen.length > 0 && Boolean(patch.privacy || patch.addTags.length || patch.removeTags.length)
  const all = chosen.length > 0 && chosen.length === page.items.length

  const toggle = (id: string) => setSelected((set) => {
    const next = new Set(set)
    if (!next.delete(id)) next.add(id)
    return next
  })

  const apply = async () => {
    setAsking(false)
    setSummary('')
    setResults({})
    setBulk(tabId, { accountId, running: true })
    setProgress({ done: 0, total: chosen.length })
    // выбранными остаются те, что не удалось изменить: их можно запустить ещё раз
    const rest = new Set(chosen.map((item) => item.id))
    let changed = 0
    let failed = 0
    let message = ''
    for (const [index, item] of chosen.entries()) {
      if (stop.current) break
      try {
        const done = await window.appApi.patchVideo({ accountId, id: item.id, ...patch })
        if (done) changed++
        rest.delete(item.id)
        setResults((list) => ({ ...list, [item.id]: done ? pack.bulkDone : pack.bulkSame }))
      } catch (error) {
        const text = String(error)
        if (text.includes('quotaExceeded')) {
          message = pack.editQuota
          break
        }
        failed++
        setResults((list) => ({ ...list, [item.id]: /video\/(?:failed )?([\w-]+)/.exec(text)?.[1] ?? pack.editFailed }))
      }
      setProgress({ done: index + 1, total: chosen.length })
    }
    setSelected(rest)
    setProgress(null)
    setSummary([message, `${pack.bulkChanged}: ${changed}`, failed ? `${pack.bulkFailed}: ${failed}` : ''].filter(Boolean).join(' · '))
    // вкладку уже могли закрыть: тогда запись о ней не возвращаем
    if (useBulk.getState().tabs[tabId]) setBulk(tabId, { accountId, running: false })
    window.dispatchEvent(new Event('yt-channel-changed'))
    void readQuota()
  }

  return (
    <PageLayout
      className="video-editor"
      sideFirst
      status={progress ? `${progress.done}/${progress.total}` : summary}
      actions={(
        <>
          {running && <Button variant="outline" size="sm" onClick={() => { stop.current = true }}>{pack.bulkStop}</Button>}
          <Button data-save="" size="sm" className="video-save" disabled={!ready || running} onClick={() => setAsking(true)}>{pack.bulkApply}</Button>
        </>
      )}
      side={(
        <>
          <Field label={pack.uploadPrivacy}><div className="flex"><Picker label={pack.uploadPrivacy} disabled={running} value={privacy} onChange={setPrivacy} items={[{ value: 'keep', label: pack.bulkKeep }, { value: 'private', label: pack.uploadPrivate }, { value: 'unlisted', label: pack.uploadUnlisted }, { value: 'public', label: pack.uploadPublic }]} /></div></Field>
          <Field label={pack.bulkAddTags}><div className="fld"><Input variant="bare" aria-label={pack.bulkAddTags} disabled={running} value={addTags} onChange={(e) => setAddTags(e.target.value)} /></div></Field>
          <Field label={pack.bulkRemoveTags}><div className="fld"><Input variant="bare" aria-label={pack.bulkRemoveTags} disabled={running} value={removeTags} onChange={(e) => setRemoveTags(e.target.value)} /></div></Field>
          <p>{`${pack.bulkSelected}: ${chosen.length} · ${pack.bulkCost}: ≈ ${cost}`}{left !== undefined && ` · ${pack.bulkLeft}: ${left}`}</p>
          {left !== undefined && cost > left && <p role="alert">{pack.bulkOver}</p>}
          {progress && <Progress value={(progress.done / progress.total) * 100} aria-label={`${progress.done}/${progress.total}`} />}
        </>
      )}
    >
      {page.items.length > 0 && (
        <label className="playlist-item">
          <Checkbox disabled={running} checked={all} onCheckedChange={() => setSelected(all ? new Set() : new Set(page.items.map((item) => item.id)))} />
          {pack.bulkAll}
        </label>
      )}
      <ul className="flex flex-col gap-1" aria-busy={loading}>
        {page.items.map((item) => (
          <li key={item.id}>
            <label className="playlist-item">
              <Checkbox disabled={running} checked={selected.has(item.id)} onCheckedChange={() => toggle(item.id)} />
              <span className="playlist-cover">{item.thumb ? <img src={item.thumb} alt="" /> : <VideoIcon />}</span>
              <FadeText>{item.title}</FadeText>
              <span className="ml-auto flex-none">{results[item.id]}</span>
            </label>
          </li>
        ))}
        {loading && !page.items.length && [0, 1, 2].map((n) => <li key={n} aria-hidden="true"><Skeleton className="h-10" /></li>)}
      </ul>
      {!loading && !page.items.length && <p>{pack.channelEmpty}</p>}
      {page.hasMore && <Button variant="outline" size="sm" className="self-center" disabled={loading || running} onClick={() => void load('more')}>{pack.channelMore}</Button>}

      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="ask-dialog" size="sm" closeLabel={pack.close} data-no-track-nav="">
          <DialogHeader>
            <DialogTitle>{`${pack.bulkConfirm}: ${chosen.length}`}</DialogTitle>
            <DialogDescription>{`${pack.bulkConfirmText}${patch.privacy && patch.privacy !== 'private' ? ` ${pack.bulkSchedule}` : ''}`}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(false)}>{pack.authCancel}</Button>
            <Button onClick={() => void apply()}>{pack.bulkApply}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageLayout>
  )
}
