import { useEffect, useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import type { UploadMeta } from '@shared/types'

const field = 'w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5'
const EMPTY = { title: '', description: '', privacy: 'private' as UploadMeta['privacy'], forKids: false }

export function UploadHost() {
  const { pack } = useI18n()
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [progress, setProgress] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const busy = progress !== null

  useEffect(() => {
    const show = () => setOpen(true)
    window.addEventListener('yt-open-upload', show)
    const off = window.appApi.onUploadProgress(setProgress)
    return () => { window.removeEventListener('yt-open-upload', show); off() }
  }, [])

  const pick = async () => {
    const name = await window.appApi.pickVideo()
    if (!name) return
    setFile(name)
    setForm((f) => ({ ...f, title: name.replace(/\.[^.]+$/, '').slice(0, 100) }))
    setMessage('')
  }

  const start = async () => {
    setMessage('')
    const account = (await window.appApi.accounts()).find((a) => a.active)
    if (!account) return setMessage(pack.uploadNoAccount)
    setProgress(0)
    try {
      const id = await window.appApi.startUpload({ ...form, accountId: account.id })
      setMessage(`${pack.uploadDone} https://youtu.be/${id}`)
    } catch (error) {
      const [, code, reason] = /(upload\/[a-z-]+|auth\/[a-z-]+)(?: (\w+))?/.exec(String(error)) ?? []
      setMessage(code === 'upload/cancelled' ? pack.uploadCancelled : `${pack.uploadFailed} (${reason ?? code ?? 'network'})`)
    } finally {
      setProgress(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>{pack.uploadTitle}</DialogTitle>
        </DialogHeader>
        <Button variant="outline" disabled={busy} onClick={() => void pick()}>{file ?? pack.uploadPick}</Button>
        <input className={field} aria-label={pack.uploadName} placeholder={pack.uploadName} maxLength={100} disabled={busy} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea className={field} rows={4} aria-label={pack.uploadDescription} placeholder={pack.uploadDescription} disabled={busy} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <select className={`${field} bg-popover`} aria-label={pack.uploadPrivacy} disabled={busy} value={form.privacy} onChange={(e) => setForm({ ...form, privacy: e.target.value as UploadMeta['privacy'] })}>
          <option value="private">{pack.uploadPrivate}</option>
          <option value="unlisted">{pack.uploadUnlisted}</option>
          <option value="public">{pack.uploadPublic}</option>
        </select>
        <label className="flex items-center gap-2">
          <input type="checkbox" disabled={busy} checked={form.forKids} onChange={(e) => setForm({ ...form, forKids: e.target.checked })} />
          {pack.uploadForKids}
        </label>
        {busy && <progress className="w-full" value={progress ?? 0} max={1} />}
        <p role="status" className="select-text break-all">{message}</p>
        {busy
          ? <Button variant="outline" onClick={() => void window.appApi.cancelUpload()}>{pack.authCancel}</Button>
          : <Button disabled={!file || !form.title.trim()} onClick={() => void start()}>{pack.uploadStart}</Button>}
      </DialogContent>
    </Dialog>
  )
}
