import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Picker } from '@/shared/ui/picker'
import { Switch } from '@/shared/ui/switch'
import { Textarea } from '@/shared/ui/textarea'
import type { UploadMeta } from '@shared/types'

const EMPTY = { title: '', description: '', tags: '', privacy: 'private', forKids: false, playlistId: '', captionLang: 'ru' }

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

/** Скрытый input за нашей кнопкой, плюс приём перетаскивания. */
function FileButton({ label, accept, disabled, onFile }: { label: ReactNode; accept: string; disabled: boolean; onFile: (file: File) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <>
      <input ref={ref} type="file" accept={accept} hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} />
      <Button variant="outline" disabled={disabled} onClick={() => ref.current?.click()}>{label}</Button>
    </>
  )
}

export function UploadForm() {
  const { pack } = useI18n()
  const [video, setVideo] = useState<File | null>(null)
  const [thumbnail, setThumbnail] = useState<File | null>(null)
  const [captions, setCaptions] = useState<File | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [playlists, setPlaylists] = useState<{ id: string; title: string }[]>([])
  const [progress, setProgress] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const videoUrl = useUrl(video)
  const thumbUrl = useUrl(thumbnail)
  const busy = progress !== null
  const running = useRef(false)
  const set = (patch: Partial<typeof EMPTY>) => setForm((f) => ({ ...f, ...patch }))

  useEffect(() => {
    const off = window.appApi.onUploadProgress((value) => { if (running.current) setProgress(value) })
    // закрытие вкладки отменяет её загрузку
    return () => { off(); if (running.current) void window.appApi.cancelUpload() }
  }, [])

  const chooseVideo = (file: File) => {
    if (!/\.(mp4|mov|mkv|webm|avi)$/i.test(file.name)) return setMessage(pack.uploadBadFile)
    setVideo(file)
    setMessage('')
    set({ title: file.name.replace(/\.[^.]+$/, '').slice(0, 100) })
    void window.appApi.accounts().then(async (list) => {
      const account = list.find((a) => a.active)
      if (account) setPlaylists(await window.appApi.playlists(account.id))
    }).catch(() => setPlaylists([]))
  }

  const start = async () => {
    if (!video) return
    setMessage('')
    const account = (await window.appApi.accounts()).find((a) => a.active)
    if (!account) return setMessage(pack.uploadNoAccount)
    running.current = true
    setProgress(0)
    try {
      const meta: UploadMeta = { ...form, accountId: account.id, privacy: form.privacy as UploadMeta['privacy'], tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean) }
      const { id, failed } = await window.appApi.startUpload(meta, { video, thumbnail, captions })
      setMessage(`${pack.uploadDone} https://youtu.be/${id}${failed.length ? `. ${pack.uploadPartly}: ${failed.join(', ')}` : ''}`)
    } catch (error) {
      const [, code, reason] = /(upload\/[a-z-]+|auth\/[a-z-]+)(?: (\w+))?/.exec(String(error)) ?? []
      setMessage(code === 'upload/cancelled' ? pack.uploadCancelled : `${pack.uploadFailed} (${reason ?? code ?? 'network'})`)
    } finally {
      running.current = false
      setProgress(null)
    }
  }

  return (
    <div
      className="mx-auto flex min-h-full w-full max-w-2xl flex-col gap-3 p-4"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && !busy) chooseVideo(f) }}
    >
      {!video ? (
        <div className="m-auto flex w-full flex-col items-center gap-3 rounded-xl border border-dashed border-input px-4 py-16 text-center">
          <p>{pack.uploadDrop}</p>
          <FileButton label={pack.uploadPick} accept="video/*,.mkv" disabled={false} onFile={chooseVideo} />
          <p role="status">{message}</p>
        </div>
      ) : (
        <>
          <video className="max-h-80 w-full rounded-lg bg-black" src={videoUrl} controls />
          <Input aria-label={pack.uploadName} placeholder={pack.uploadName} maxLength={100} disabled={busy} value={form.title} onChange={(e) => set({ title: e.target.value })} />
          <Textarea aria-label={pack.uploadDescription} placeholder={pack.uploadDescription} disabled={busy} value={form.description} onChange={(e) => set({ description: e.target.value })} />
          <Input aria-label={pack.uploadTags} placeholder={pack.uploadTags} disabled={busy} value={form.tags} onChange={(e) => set({ tags: e.target.value })} />
          <Picker label={pack.uploadPrivacy} disabled={busy} value={form.privacy} onChange={(privacy) => set({ privacy })} items={[{ value: 'private', label: pack.uploadPrivate }, { value: 'unlisted', label: pack.uploadUnlisted }, { value: 'public', label: pack.uploadPublic }]} />
          <Picker label={pack.uploadPlaylist} disabled={busy} value={form.playlistId} onChange={(playlistId) => set({ playlistId })} items={[{ value: '', label: pack.uploadNoPlaylist }, ...playlists.map((p) => ({ value: p.id, label: p.title }))]} />
          <label className="flex items-center justify-between gap-2">
            {pack.uploadForKids}
            <Switch disabled={busy} checked={form.forKids} onCheckedChange={(forKids) => set({ forKids })} />
          </label>
          {thumbUrl && <img className="aspect-video w-60 rounded-lg object-cover" src={thumbUrl} alt="" />}
          <FileButton label={thumbnail?.name ?? pack.uploadThumbnail} accept=".jpg,.jpeg,.png" disabled={busy} onFile={setThumbnail} />
          <FileButton label={captions?.name ?? pack.uploadCaptions} accept=".srt,.vtt" disabled={busy} onFile={setCaptions} />
          {captions && <Picker label={pack.uploadCaptionLang} disabled={busy} value={form.captionLang} onChange={(captionLang) => set({ captionLang })} items={[{ value: 'ru', label: pack.uploadRussian }, { value: 'en', label: 'English' }]} />}
          {busy && <progress className="w-full" value={progress ?? 0} max={1} />}
          <p role="status" className="select-text break-all">{message}</p>
          {busy
            ? <Button variant="outline" onClick={() => void window.appApi.cancelUpload()}>{pack.authCancel}</Button>
            : <Button disabled={!form.title.trim()} onClick={() => void start()}>{pack.uploadStart}</Button>}
        </>
      )}
    </div>
  )
}
