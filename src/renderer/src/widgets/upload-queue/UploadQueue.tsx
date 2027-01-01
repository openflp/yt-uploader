import { useEffect, useState } from 'react'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Skeleton } from '@/shared/ui/skeleton'
import { Progress } from '@/shared/ui/progress'
import { notify } from '@/shared/lib/notify'
import type { JobAction, JobView, QueueSnapshot } from '@shared/upload'

export function UploadQueue() {
  const { pack } = useI18n()
  const [snapshot, setSnapshot] = useState<QueueSnapshot | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    // уведомляем о переходах в done/failed; то, что было таким при запуске, уже показано
    let seen: Map<string, string> | null = null
    let alive = true
    const show = (next: QueueSnapshot) => {
      if (!alive) return
      for (const job of next.jobs) {
        if (!seen || seen.get(job.id) === job.state) continue
        if (job.state === 'done') notify({ kind: 'ok', text: `${job.title}: https://youtu.be/${job.videoId}` })
        if (job.state === 'failed') notify({ kind: 'err', text: `${job.title}: ${job.error}` })
      }
      seen = new Map(next.jobs.map((job) => [job.id, job.state]))
      setSnapshot(next)
    }
    const off = window.appApi.onQueue(show)
    void window.appApi.queueList().then((first) => { if (!seen) show(first) }, () => { if (alive) setFailed(true) })
    return () => { alive = false; off() }
  }, [])

  const status = (job: JobView) => {
    if (job.state === 'failed') return `${pack.uploadFailed} (${job.error})`
    if (job.state === 'queued') return job.error ? pack.queueWaiting : pack.queueQueued
    const names = { uploading: pack.queueUploading, extras: pack.queueExtras, paused: pack.queuePaused, done: pack.queueDone, cancelled: pack.uploadCancelled }
    return job.missed.length ? `${names[job.state]}. ${pack.uploadPartly}: ${job.missed.join(', ')}` : names[job.state]
  }

  const actions = (job: JobView): [JobAction, string][] => {
    if (job.state === 'paused') return [['resume', pack.queueResume], ['cancel', pack.authCancel]]
    if (job.state === 'failed') return [['retry', pack.queueRetry], ['remove', pack.uploadRemove]]
    if (job.state === 'done' || job.state === 'cancelled') return [['remove', pack.uploadRemove]]
    return [['pause', pack.queuePause], ['cancel', pack.authCancel]]
  }

  return (
    <section className="flex flex-col gap-3 p-3" aria-label={pack.queueTitle}>
      <h2 className="font-semibold">{pack.queueTitle}</h2>
      {snapshot && <small className="opacity-60">{pack.queueQuota}: {pack.queueUploads} {snapshot.quota.uploads}/{snapshot.quota.uploadsLimit}, {pack.queueUnits} {snapshot.quota.units}/{snapshot.quota.unitsLimit}</small>}
      {!snapshot && !failed && [0, 1].map((n) => <Skeleton key={n} className="h-20 rounded-lg" />)}
      {(failed || snapshot) && !snapshot?.jobs.length && <p className="opacity-60">{pack.queueEmpty}</p>}
      {snapshot?.jobs.map((job) => (
        <article key={job.id} className="flex flex-col gap-1.5 rounded-lg border border-input p-2">
          <span className="break-words" title={job.fileName}>{job.title}</span>
          <small className="opacity-60" role="status">{status(job)}</small>
          {job.state !== 'done' && job.state !== 'cancelled' && <Progress aria-label={job.title} value={job.progress * 100} />}
          {job.videoId && <small className="select-text break-all">https://youtu.be/{job.videoId}</small>}
          <div className="flex gap-2">
            {actions(job).map(([action, label]) => <Button key={action} variant="outline" size="sm" onClick={() => void window.appApi.queueAct(job.id, action)}>{label}</Button>)}
          </div>
        </article>
      ))}
    </section>
  )
}
