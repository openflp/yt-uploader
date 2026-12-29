import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import './upload.css'
import { Input } from '@/shared/ui/input'
import { Picker } from '@/shared/ui/picker'
import { Switch } from '@/shared/ui/switch'
import type { UploadMeta } from '@shared/types'
import { DESCRIPTION_MAX_BYTES, descriptionFromText, shapeOf, type Shape } from '@shared/upload'

const EMPTY = { title: '', description: '', tags: '', privacy: 'private', forKids: false, playlistId: '', captionLang: 'ru', publishAt: '' }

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

export function UploadForm({ onQueued }: { onQueued: () => void }) {
  const { pack } = useI18n()
  const [videos, setVideos] = useState<{ file: File; title: string; shape: Shape }[]>([])
  const [thumbnail, setThumbnail] = useState<File | null>(null)
  const [captions, setCaptions] = useState<File | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [playlists, setPlaylists] = useState<{ id: string; title: string }[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const single = videos.length === 1 ? videos[0]! : null
  const videoUrl = useUrl(single?.file ?? null)
  const thumbUrl = useUrl(thumbnail)
  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }))
  const shapes: Record<Shape, string> = { wide: '16:9', shorts: 'Shorts', other: pack.uploadShapeOther, unknown: pack.uploadShapeUnknown }

  const addVideos = async (files: File[]) => {
    const good = files.filter((file) => /\.(mp4|mov|mkv|webm|avi)$/i.test(file.name))
    setMessage(good.length < files.length ? pack.uploadBadFile : '')
    if (!good.length) return
    const added = await Promise.all(good.map(async (file) => ({ file, title: file.name.replace(/\.[^.]+$/, '').slice(0, 100), shape: await readShape(file) })))
    setVideos((list) => [...list, ...added].slice(0, 50))
    const account = (await window.appApi.accounts()).find((a) => a.active)
    if (account) setPlaylists(await window.appApi.playlists(account.id).catch(() => []))
  }

  const readText = async (file: File) => {
    const text = file.size <= DESCRIPTION_MAX_BYTES + 8192 ? descriptionFromText(await file.text()) : null
    if (text === null) return setMessage(pack.uploadBadText)
    set({ description: text })
    setMessage('')
  }

  const start = async () => {
    setMessage('')
    setBusy(true)
    try {
      const account = (await window.appApi.accounts()).find((a) => a.active)
      if (!account) return setMessage(pack.uploadNoAccount)
      const meta = (title: string): UploadMeta => ({
        ...form,
        title,
        accountId: account.id,
        privacy: form.privacy as UploadMeta['privacy'],
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        publishAt: form.privacy === 'private' && form.publishAt ? new Date(form.publishAt).toISOString() : ''
      })
      const rejected = await window.appApi.addToQueue(videos.map(({ file, title }) => ({ meta: meta(title), video: file, thumbnail: single ? thumbnail : null, captions: single ? captions : null })))
      const left = new Set(rejected.map((r) => r.name))
      setVideos((list) => list.filter((v) => left.has(v.file.name)))
      if (!left.size) {
        setForm(EMPTY)
        setThumbnail(null)
        setCaptions(null)
      }
      const reasons: Record<string, string> = { 'upload/duplicate': pack.uploadDuplicate, 'upload/not-video': pack.uploadBadFile }
      setMessage(rejected.map((r) => `${r.name}: ${reasons[r.reason] ?? `${pack.uploadFailed} (${r.reason})`}`).join('; '))
      if (rejected.length < videos.length) onQueued()
    } catch (error) {
      setMessage(String(error).includes('upload/bad-schedule') ? pack.uploadBadSchedule : pack.uploadBadMeta)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="upload-form mx-auto flex min-h-full w-full max-w-2xl flex-col gap-3 p-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); if (!busy) void addVideos([...e.dataTransfer.files]) }}
    >
      {!videos.length ? (
        <div className="m-auto flex w-full flex-col items-center gap-3 rounded-xl border border-dashed border-input px-4 py-16 text-center">
          <p>{pack.uploadDrop}</p>
          <FileButton label={pack.uploadPick} accept="video/*,.mkv" multiple disabled={false} onFiles={(files) => void addVideos(files)} />
          <p role="status">{message}</p>
        </div>
      ) : (
        <>
          {single && <video className="max-h-80 w-full rounded-lg bg-black" src={videoUrl} controls />}
          {videos.map((video, index) => (
            <div key={`${video.file.name}-${index}`} className="flex items-center gap-2">
              <div className="fld"><Input variant="bare" aria-label={pack.uploadName} placeholder={pack.uploadName} maxLength={100} disabled={busy} value={video.title} onChange={(e) => setVideos((list) => list.map((v, i) => (i === index ? { ...v, title: e.target.value } : v)))} /></div>
              <small className="shrink-0 opacity-60">{shapes[video.shape]}</small>
              <button type="button" className="fld upload-button upload-button-side" disabled={busy} onClick={() => setVideos((list) => list.filter((_, i) => i !== index))}>{pack.uploadRemove}</button>
            </div>
          ))}
          <FileButton label={pack.uploadAddMore} accept="video/*,.mkv" multiple disabled={busy} onFiles={(files) => void addVideos(files)} />
          <div className="fld upload-text"><textarea aria-label={pack.uploadDescription} placeholder={pack.uploadDescription} disabled={busy} value={form.description} onChange={(e) => set({ description: e.target.value })} /></div>
          <FileButton label={pack.uploadFromText} accept=".txt,text/plain" disabled={busy} onFiles={([file]) => void readText(file!)} />
          <div className="fld flex-none"><Input variant="bare" aria-label={pack.uploadTags} placeholder={pack.uploadTags} disabled={busy} value={form.tags} onChange={(e) => set({ tags: e.target.value })} /></div>
          <div className="flex shrink-0"><Picker label={pack.uploadPrivacy} disabled={busy} value={form.privacy} onChange={(privacy) => set({ privacy })} items={[{ value: 'private', label: pack.uploadPrivate }, { value: 'unlisted', label: pack.uploadUnlisted }, { value: 'public', label: pack.uploadPublic }]} /></div>
          {form.privacy === 'private' && (
            <label className="flex items-center justify-between gap-2">
              {pack.uploadSchedule}
              <span className="fld max-w-56"><Input variant="bare" type="datetime-local" disabled={busy} value={form.publishAt} onChange={(e) => set({ publishAt: e.target.value })} /></span>
            </label>
          )}
          <div className="flex shrink-0"><Picker label={pack.uploadPlaylist} disabled={busy} value={form.playlistId} onChange={(playlistId) => set({ playlistId })} items={[{ value: '', label: pack.uploadNoPlaylist }, ...playlists.map((p) => ({ value: p.id, label: p.title }))]} /></div>
          <label className="flex items-center justify-between gap-2">
            {pack.uploadForKids}
            <Switch variant="bare" className="st-switch" disabled={busy} checked={form.forKids} onCheckedChange={(forKids) => set({ forKids })} />
          </label>
          {single && (
            <>
              {thumbUrl && <img className="aspect-video w-60 rounded-lg object-cover" src={thumbUrl} alt="" />}
              <FileButton label={thumbnail?.name ?? pack.uploadThumbnail} accept=".jpg,.jpeg,.png" disabled={busy} onFiles={([file]) => setThumbnail(file!)} />
              <FileButton label={captions?.name ?? pack.uploadCaptions} accept=".srt,.vtt" disabled={busy} onFiles={([file]) => setCaptions(file!)} />
              {captions && <div className="flex shrink-0"><Picker label={pack.uploadCaptionLang} disabled={busy} value={form.captionLang} onChange={(captionLang) => set({ captionLang })} items={[{ value: 'ru', label: pack.uploadRussian }, { value: 'en', label: 'English' }]} /></div>}
            </>
          )}
          <p role="status" className="select-text break-all">{message}</p>
          <Button className="upload-submit shrink-0" disabled={busy || videos.some((v) => !v.title.trim())} onClick={() => void start()}>{pack.uploadStart}</Button>
        </>
      )}
    </div>
  )
}
