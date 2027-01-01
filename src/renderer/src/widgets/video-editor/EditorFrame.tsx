import { useEffect, useState, type ReactNode } from 'react'
import { isDirty, useEdits, type AnyForm, type Edit } from '@/features/edit'
import { useTabs } from '@/features/tabs'
import { useI18n } from '@/shared/i18n'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu'
import { MoreIcon } from '@/shared/ui/icons'
import { PageLayout } from '@/shared/ui/page-layout'
import { Skeleton } from '@/shared/ui/skeleton'
import './video-editor.css'

interface Props {
  tabId: number
  load: (edit: Edit) => Promise<AnyForm>
  /** Возвращает то, что записано; у нового объекта с выданным id. */
  save: (edit: Edit, form: AnyForm) => Promise<AnyForm>
  remove: (edit: Edit) => Promise<void>
  url: (id: string) => string
  deleteTitle: string
  deleteText: string
  fields: (form: AnyForm, busy: boolean) => { main: ReactNode; side: ReactNode }
  /** Под полями основной колонки, только у уже созданного объекта. */
  extra?: (edit: Edit) => ReactNode
}

/** Общий каркас редактора: загрузка, сохранение, удаление и их ошибки. */
export function EditorFrame({ tabId, load, save, remove, url, deleteTitle, deleteText, fields, extra }: Props) {
  const { pack } = useI18n()
  const edit = useEdits((state) => state.edits[tabId])
  const { patch, drop } = useEdits.getState()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [asking, setAsking] = useState(false)
  const [channel, setChannel] = useState('')

  const explain = (error: unknown) => {
    const text = String(error)
    if (text.includes('video/not-found')) return pack.editNotFound
    if (text.includes('video/bad-meta')) return pack.uploadBadMeta
    if (text.includes('quotaExceeded')) return pack.editQuota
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

  const reload = () => run(async () => {
    const form = await load(edit!)
    patch(tabId, { saved: form, form })
  })

  useEffect(() => {
    if (!edit) return
    if (!edit.form) void reload()
    // в какой канал пойдёт запись, должно быть видно до нажатия
    void window.appApi.accounts().then((list) => setChannel(list.find((a) => a.id === edit.accountId)?.title ?? ''), () => {})
  }, [edit?.accountId])

  if (!edit) return null
  const { form } = edit
  const changed = () => window.dispatchEvent(new CustomEvent('yt-channel-changed'))

  const cover = edit.thumb && <img className="aspect-video w-full rounded-lg object-cover" src={edit.thumb} alt="" />

  // заглушки повторяют сетку страницы: после загрузки ничего не прыгает
  if (!form) {
    return (
      <PageLayout
        className="video-editor"
        aria-busy={busy}
        actions={busy ? <Skeleton className="h-7 w-28" /> : <Button variant="outline" size="sm" onClick={() => void reload()}>{pack.queueRetry}</Button>}
        side={<>{cover || <Skeleton className="aspect-video w-full" />}{busy && [0, 1, 2].map((n) => <Skeleton key={n} className="h-12" />)}</>}
      >
        {busy ? <><Skeleton className="h-12" /><Skeleton className="h-56" /><Skeleton className="h-12" /></> : <p role="status" className="select-text">{message}</p>}
      </PageLayout>
    )
  }

  const created = Boolean(edit.itemId)
  const dirty = isDirty(edit)

  const submit = () => run(async () => {
    const next = await save(edit, { ...form, title: form.title.trim() })
    patch(tabId, { itemId: next.id, saved: next, form: next, title: next.title })
    changed()
    setMessage(pack.editSaved)
  })

  const destroy = () => {
    setAsking(false)
    void run(async () => {
      await remove(edit)
      changed()
      const tabs = useTabs.getState()
      // последняя вкладка не закрывается: сначала открываем пустую
      if (tabs.tabs.length === 1) tabs.open('new')
      useTabs.getState().close(tabId)
      drop(tabId)
    })
  }

  const { main, side } = fields(form, busy)

  return (
    <PageLayout
      className="video-editor"
      status={message}
      actions={(
        <>
          {created && <Button variant="ghost" size="sm" disabled={busy || !dirty} onClick={() => patch(tabId, { form: edit.saved })}>{pack.editReset}</Button>}
          <Button data-save="" size="sm" className="video-save" disabled={busy || (created && !dirty) || !form.title.trim()} onClick={() => void submit()}>{created ? pack.editSave : pack.editCreate}</Button>
          {created && (
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild><Button variant="ghost" size="icon-sm" aria-label={pack.pageMore} title={pack.pageMore}><MoreIcon /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => void window.appApi.openLink(url(edit.itemId))}>{pack.editOpen}</DropdownMenuItem>
                <DropdownMenuItem variant="destructive" disabled={busy} onSelect={() => setAsking(true)}>{deleteTitle.replace('?', '')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      )}
      side={<>{cover}<small className="opacity-60">{pack.editChannel}: {channel}</small>{side}</>}
    >
      {main}
      {created && extra?.(edit)}
      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent className="ask-dialog" size="sm" closeLabel={pack.close} data-no-track-nav="">
          <DialogHeader>
            <DialogTitle>{deleteTitle}</DialogTitle>
            <DialogDescription>«{edit.title}», {channel}. {deleteText}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(false)}>{pack.authCancel}</Button>
            <Button variant="destructive" onClick={destroy}>{pack.editDelete}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageLayout>
  )
}
