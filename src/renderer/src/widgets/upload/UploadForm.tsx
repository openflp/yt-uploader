import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { useDrafts, type DraftFile, type Shared } from '@/features/drafts'
import { renderVideo } from '@/features/render'
import { applyTemplate, isAudioName } from '@shared/render'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import './upload.css'
import { uploadDefaults } from '@/features/settings'
import { Input } from '@/shared/ui/input'
import { Field, PageLayout } from '@/shared/ui/page-layout'
import { Picker } from '@/shared/ui/picker'
import { Switch } from '@/shared/ui/switch'
import { Textarea } from '@/shared/ui/textarea'
import type { UploadMeta } from '@shared/types'
import { DESCRIPTION_MAX_BYTES, descriptionFromText, shapeOf, type Shape } from '@shared/upload'

function useUrl(file: File | null) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!file) return setUrl(undefined)
    const next = URL.createObjectURL(file)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file])
  return url
}

/** Формат кадра по метаданным; контейнеры, которые Chromium не читает, остаются без отметки. */
function readShape(file: File): Promise<Shape> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    const done = (shape: Shape) => { URL.revokeObjectURL(url); video.removeAttribute('src'); resolve(shape) }
    video.preload = 'metadata'
    video.onloadedmetadata = () => done(shapeOf(video.videoWidth, video.videoHeight, video.duration))
    video.onerror = () => done('unknown')
    video.src = url
  })
}

/** Скрытый input за нашей кнопкой, плюс приём перетаскивания. */
function FileButton({ label, accept, disabled, multiple, onFiles }: { label: ReactNode; accept: string; disabled: boolean; multiple?: boolean; onFiles: (files: File[]) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={ref} type="file" accept={accept} multiple={multiple} hidden onChange={(e) => { const list = [...(e.target.files ?? [])]; if (list.length) onFiles(list); e.target.value = '' }} />
      <Button variant="outline" disabled={disabled} onClick={() => ref.current?.click()}>{label}</Button>
    </>
  )
}

export function UploadForm({ tabId, onQueued }: { tabId: number; onQueued: () => void }) {
  const { pack } = useI18n()
  const draft = useDrafts((state) => state.drafts[tabId])
  const { add, patch, patchFile, remove } = useDrafts.getState()
  const [playlists, setPlaylists] = useState<{ id: string; title: string }[]>([])
  const [badFile, setBadFile] = useState('')
  const files = draft?.files ?? []
  const current = files.find((f) => f.id === draft?.selected) ?? null
  const videoUrl = useUrl(current?.file ?? null)
  const thumbUrl = useUrl(current?.thumbnail ?? null)
  const filled = files.length > 0
  const shapes: Record<Shape, string> = { wide: '16:9', shorts: 'Shorts', other: pack.uploadShapeOther, unknown: pack.uploadShapeUnknown }

  useEffect(() => {
    if (!filled) return
    const load = () => void (async () => {
      const account = (await window.appApi.accounts()).find((a) => a.active)
      setPlaylists(account ? await window.appApi.playlists(account.id) : [])
    })().catch(() => setPlaylists([]))
    load()
    // другой аккаунт: у него свои плейлисты
    window.addEventListener('yt-accounts-changed', load)
    return () => window.removeEventListener('yt-accounts-changed', load)
  }, [filled])

  const addVideos = async (list: File[]) => {
    const good = list.filter((file) => /\.(mp4|mov|mkv|webm|avi)$/i.test(file.name) || isAudioName(file.name))
    // пара «трек + обложка»: картинка с тем же именем, что у трека
    const stem = (name: string) => name.replace(/\.[^.]+$/, '').toLowerCase()
    const images = new Map(list.filter((file) => /\.(jpe?g|png)$/i.test(file.name)).map((file) => [stem(file.name), file]))
    const warning = good.length + images.size < list.length ? pack.uploadBadFile : ''
    setBadFile(warning)
    if (!good.length) return
    add(tabId, await Promise.all(good.map(async (file) => ({ file, title: file.name.replace(/\.[^.]+$/, '').slice(0, 100), shape: isAudioName(file.name) ? ('unknown' as const) : await readShape(file), cover: images.get(stem(file.name)) ?? null }))), uploadDefaults())
    patch(tabId, { message: warning })
  }

  const drop = {
    onDragOver: (e: DragEvent) => e.preventDefault(),
    onDrop: (e: DragEvent) => { e.preventDefault(); if (!draft?.busy) void addVideos([...e.dataTransfer.files]) }
  }

  if (!draft || !filled) {
    return (
      <div className="upload-form upload-empty mx-auto flex w-full max-w-2xl flex-1 flex-col gap-3 p-4" {...drop}>
        <div className="m-auto flex w-full flex-col items-center gap-3 rounded-xl border border-dashed border-input px-4 py-16 text-center">
          <p>{pack.uploadDrop}</p>
          <FileButton label={pack.uploadPick} accept="video/*,.mkv,.mp3,.wav,.flac,.ogg,.aac,.jpg,.jpeg,.png" multiple disabled={false} onFiles={(list) => void addVideos(list)} />
          <p role="status">{badFile}</p>
        </div>
      </div>
    )
  }

  const { shared, busy, message } = draft
  const setShared = (next: Partial<Shared>) => patch(tabId, { shared: { ...shared, ...next } })
  const setFile = (next: Partial<DraftFile>) => current && patchFile(tabId, current.id, next)
  // одни и те же поля правят либо файл, либо всю папку
  const values = current ?? shared
  const set = (next: { description?: string; tags?: string; privacy?: string }) => (current ? setFile(next) : setShared(next))
  const hint = (label: string) => (current ? `${label} (${pack.uploadInherit})` : label)
  const privacies = [{ value: 'private', label: pack.uploadPrivate }, { value: 'unlisted', label: pack.uploadUnlisted }, { value: 'public', label: pack.uploadPublic }]

  // пустой шаблон поле не трогает
  const applyTemplates = () => {
    for (const f of files.filter((x) => isAudioName(x.file.name))) {
      patchFile(tabId, f.id, {
        ...(shared.template.trim() && { title: applyTemplate(shared.template, f.file.name).slice(0, 100) }),
        ...(shared.descriptionTemplate.trim() && { description: applyTemplate(shared.descriptionTemplate, f.file.name) })
      })
    }
  }

  const readText = async (file: File) => {
    const text = file.size <= DESCRIPTION_MAX_BYTES + 8192 ? descriptionFromText(await file.text()) : null
    if (text === null) return patch(tabId, { message: pack.uploadBadText })
    set({ description: text })
    patch(tabId, { message: '' })
  }

  const start = async (list: DraftFile[]) => {
    const abort = new AbortController()
    patch(tabId, { busy: true, message: '', abort })
    try {
      const account = (await window.appApi.accounts()).find((a) => a.active)
      if (!account) return patch(tabId, { message: pack.uploadNoAccount })
      const meta = (f: DraftFile): UploadMeta => {
        const privacy = (f.privacy || shared.privacy) as UploadMeta['privacy']
        return {
          accountId: account.id,
          title: f.title,
          description: f.description || shared.description,
          tags: (f.tags || shared.tags).split(',').map((t) => t.trim()).filter(Boolean),
          privacy,
          forKids: shared.forKids,
          playlistId: shared.playlistId,
          captionLang: f.captionLang,
          publishAt: privacy === 'private' && shared.publishAt ? new Date(shared.publishAt).toISOString() : ''
        }
      }
      const audio = list.filter((f) => isAudioName(f.file.name))
      if (audio.some((f) => !(f.cover ?? shared.cover))) return patch(tabId, { message: pack.uploadNoCover })
      const videos = list.filter((f) => !audio.includes(f))
      const rejected = videos.length ? await window.appApi.addToQueue(videos.map((f) => ({ meta: meta(f), video: f.file, thumbnail: f.thumbnail, captions: f.captions }))) : []
      for (const f of audio) {
        const id = await renderVideo(f.file, (f.cover ?? shared.cover)!, abort.signal, (value) => patch(tabId, { message: `${pack.uploadRendering} ${f.file.name}: ${Math.floor(value * 100)}%` }))
        const failed = await window.appApi.queueRendered(id, meta(f), f.thumbnail, f.captions)
        rejected.push(...failed.map((r) => ({ ...r, name: f.file.name })))
        // готовое убираем сразу: отмена на следующем треке не приведёт к дублю
        if (!failed.length) remove(tabId, [f.id])
      }
      const left = new Set(rejected.map((r) => r.name))
      remove(tabId, list.filter((f) => !left.has(f.file.name)).map((f) => f.id))
      const reasons: Record<string, string> = { 'upload/duplicate': pack.uploadDuplicate, 'upload/not-video': pack.uploadBadFile }
      patch(tabId, { message: rejected.map((r) => `${r.name}: ${reasons[r.reason] ?? `${pack.uploadFailed} (${r.reason})`}`).join('; ') })
      if (rejected.length < list.length) onQueued()
    } catch (error) {
      const text = String(error)
      const known: [string, string][] = [['upload/bad-schedule', pack.uploadBadSchedule], ['render/cancelled', ''], ['render/no-codec', pack.uploadNoCodec], ['render/no-space', pack.uploadNoSpace], ['render/', pack.uploadRenderFailed]]
      // у неизвестного сбоя рендера показываем причину: без неё его не найти
      const detail = text.includes('render/') && !/render\/(cancelled|no-codec|no-space)/.test(text) ? `: ${text.slice(text.indexOf('render/'), 300)}` : ''
      patch(tabId, { message: (known.find(([code]) => text.includes(code))?.[1] ?? pack.uploadBadMeta) + detail })
    } finally {
      patch(tabId, { busy: false })
    }
  }

  const list = current ? [current] : files
  const hasAudio = files.some((f) => isAudioName(f.file.name))

  return (
    <PageLayout
      className="upload-form"
      sideFirst={Boolean(current)}
      {...drop}
      status={message}
      actions={(
        <>
          {busy && <Button variant="outline" size="sm" onClick={() => draft.abort?.abort()}>{pack.authCancel}</Button>}
          <Button data-save="" size="sm" className="upload-submit" disabled={busy || list.some((f) => !f.title.trim())} onClick={() => void start(list)}>{current ? pack.uploadStart : pack.uploadAll}</Button>
        </>
      )}
      side={(
        <>
          {current && <video key={current.id} className="aspect-video w-full rounded-lg bg-black" src={videoUrl} controls />}
          <Field label={pack.uploadPrivacy}><div className="flex"><Picker label={pack.uploadPrivacy} disabled={busy} value={values.privacy} onChange={(privacy) => set({ privacy })} items={current ? [{ value: '', label: pack.uploadInherit }, ...privacies] : privacies} /></div></Field>
          {current ? (
            <>
              {thumbUrl && <img className="aspect-video w-full rounded-lg object-cover" src={thumbUrl} alt="" />}
              <FileButton label={current.thumbnail?.name ?? pack.uploadThumbnail} accept=".jpg,.jpeg,.png" disabled={busy} onFiles={([thumbnail]) => setFile({ thumbnail: thumbnail! })} />
              <FileButton label={current.captions?.name ?? pack.uploadCaptions} accept=".srt,.vtt" disabled={busy} onFiles={([captions]) => setFile({ captions: captions! })} />
              {current.captions && <Field label={pack.uploadCaptionLang}><div className="flex"><Picker label={pack.uploadCaptionLang} disabled={busy} value={current.captionLang} onChange={(captionLang) => setFile({ captionLang })} items={[{ value: 'ru', label: pack.uploadRussian }, { value: 'en', label: 'English' }]} /></div></Field>}
              {isAudioName(current.file.name) && <FileButton label={current.cover?.name ?? pack.uploadCover} accept=".jpg,.jpeg,.png" disabled={busy} onFiles={([cover]) => setFile({ cover: cover! })} />}
            </>
          ) : (
            <>
              {shared.privacy === 'private' && <Field label={pack.uploadSchedule}><div className="fld"><Input variant="bare" type="datetime-local" aria-label={pack.uploadSchedule} disabled={busy} value={shared.publishAt} onChange={(e) => setShared({ publishAt: e.target.value })} /></div></Field>}
              <Field label={pack.uploadPlaylist}><div className="flex"><Picker label={pack.uploadPlaylist} disabled={busy} value={shared.playlistId} onChange={(playlistId) => setShared({ playlistId })} items={[{ value: '', label: pack.uploadNoPlaylist }, ...playlists.map((p) => ({ value: p.id, label: p.title }))]} /></div></Field>
              <label className="flex items-center justify-between gap-2">
                {pack.uploadForKids}
                <Switch variant="bare" className="st-switch" disabled={busy} checked={shared.forKids} onCheckedChange={(forKids) => setShared({ forKids })} />
              </label>
              {hasAudio && <FileButton label={shared.cover?.name ?? pack.uploadCover} accept=".jpg,.jpeg,.png" disabled={busy} onFiles={([cover]) => setShared({ cover: cover! })} />}
              <FileButton label={pack.uploadAddMore} accept="video/*,.mkv,.mp3,.wav,.flac,.ogg,.aac,.jpg,.jpeg,.png" multiple disabled={busy} onFiles={(more) => void addVideos(more)} />
            </>
          )}
        </>
      )}
    >
      {current && (
        <Field label={`${pack.uploadName} · ${shapes[current.shape]}`}><div className="fld"><Input variant="bare" aria-label={pack.uploadName} maxLength={100} disabled={busy} value={current.title} onChange={(e) => setFile({ title: e.target.value })} /></div></Field>
      )}
      <Field label={hint(pack.uploadDescription)}><div className="fld pl-text"><Textarea variant="bare" aria-label={pack.uploadDescription} disabled={busy} value={values.description} onChange={(e) => set({ description: e.target.value })} /></div></Field>
      <div className="flex"><FileButton label={pack.uploadFromText} accept=".txt,text/plain" disabled={busy} onFiles={([file]) => void readText(file!)} /></div>
      <Field label={hint(pack.uploadTags)}><div className="fld"><Input variant="bare" aria-label={pack.uploadTags} disabled={busy} value={values.tags} onChange={(e) => set({ tags: e.target.value })} /></div></Field>
      {!current && hasAudio && (
        <>
          <Field label={pack.uploadTemplate}><div className="fld"><Input variant="bare" aria-label={pack.uploadTemplate} disabled={busy} value={shared.template} onChange={(e) => setShared({ template: e.target.value })} /></div></Field>
          <Field label={pack.uploadDescTemplate}><div className="fld pl-text"><Textarea variant="bare" aria-label={pack.uploadDescTemplate} disabled={busy} value={shared.descriptionTemplate} onChange={(e) => setShared({ descriptionTemplate: e.target.value })} /></div></Field>
          <div className="flex"><Button variant="outline" disabled={busy || (!shared.template.trim() && !shared.descriptionTemplate.trim())} onClick={applyTemplates}>{pack.uploadTemplateApply}</Button></div>
        </>
      )}
    </PageLayout>
  )
}
