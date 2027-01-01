import { useState, type ReactNode } from 'react'
import { useDrafts, type DraftFile } from '@/features/drafts'
import { useTabs } from '@/features/tabs'
import { useI18n } from '@/shared/i18n'
import { usePresence } from '@/shared/lib/use-presence'
import { AxisScroll } from '@/shared/ui/axis-scroll'
import { FadeText } from '@/shared/ui/fade-text'
import { isAudioName } from '@shared/render'
import { Cover, usePreview } from './cover'
import { Folder } from './folder'
import { Button } from '@/shared/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { AudioIcon, CloseIcon, ImageIcon, VideoIcon } from '@/shared/ui/icons'

/** Строка списка, которая плавно раскрывается при появлении и схлопывается при удалении. */
function Item({ leaving, onGone, children }: { leaving: boolean; onGone: () => void; children: ReactNode }) {
  return (
    <li className="draft-item" data-leaving={leaving ? '' : undefined} inert={leaving} onAnimationEnd={(e) => { if (leaving && e.target === e.currentTarget) onGone() }}>
      <div>{children}</div>
    </li>
  )
}

function Files({ files, render }: { files: DraftFile[]; render: (file: DraftFile) => ReactNode }) {
  const [list, done] = usePresence(files, (f) => f.id)
  return <ul>{list.map(({ item, key, leaving }) => <Item key={key} leaving={leaving} onGone={() => done(key)}>{render(item)}</Item>)}</ul>
}

/** Обложка файла в очереди на отправку: своя, для трека общая папки, для видео кадр из ролика. */
function DraftCover({ file, shared }: { file: DraftFile; shared: File | null }) {
  const audio = isAudioName(file.file.name)
  const preview = usePreview(file.thumbnail ?? (audio ? (file.cover ?? shared) : file.file))
  return <Cover {...preview}>{audio ? <AudioIcon /> : file.file.type.startsWith('image/') ? <ImageIcon /> : <VideoIcon />}</Cover>
}

/** Папки незагруженных файлов: по одной на вкладку, в порядке вкладок. */
export function DraftList() {
  const { pack } = useI18n()
  const { tabs, activeId } = useTabs()
  const { drafts, patch, remove } = useDrafts()
  const [closed, setClosed] = useState<ReadonlySet<number>>(new Set())

  const [asking, setAsking] = useState<number | null>(null)
  const removeFolder = () => {
    const draft = asking === null ? undefined : drafts[asking]
    if (asking !== null && draft && !draft.busy) remove(asking, draft.files.map((f) => f.id))
    setAsking(null)
  }

  const show = (tab: number, selected: string | null) => {
    patch(tab, { selected })
    useTabs.getState().select(tab)
    useTabs.getState().setKind(tab, 'upload')
  }
  const toggle = (tab: number) => setClosed((set) => {
    const next = new Set(set)
    if (!next.delete(tab)) next.add(tab)
    return next
  })

  const [folders, done] = usePresence(
    tabs.flatMap(({ id, kind }) => (drafts[id]?.files.length ? [{ id, kind, draft: drafts[id] }] : [])),
    (f) => String(f.id)
  )

  // тени и ползунок пересчитываются, когда меняется состав или раскрытие
  const watch = folders.map(({ item }) => `${item.id}:${item.draft.files.length}:${closed.has(item.id)}`).join()

  return (
    <AxisScroll className="draft-scroll" shade watch={watch}>
      {(ref) => (
    <div ref={ref} className="video-list">
    <ul>
      {folders.map(({ item: { id, kind, draft }, key, leaving }) => {
        const open = !closed.has(id)
        const here = id === activeId && kind === 'upload'
        const name = `${pack.uploadBatch} ${draft.n}`
        return (
          <Item key={key} leaving={leaving} onGone={() => done(key)}>
            <Folder
              name={name}
              count={draft.files.length}
              open={open}
              selected={here && !draft.selected}
              onToggle={() => toggle(id)}
              onSelect={() => show(id, null)}
              action={<button type="button" className="draft-action" aria-label={`${pack.uploadRemove}: ${name}`} disabled={draft.busy} onClick={() => setAsking(id)}><CloseIcon /></button>}
            >
              <Files
                files={draft.files}
                render={(file) => (
                  <div className="draft-row media-row" data-selected={here && draft.selected === file.id ? '' : undefined}>
                    <button type="button" className="video-row" title={file.file.name} onClick={() => show(id, file.id)}>
                      <DraftCover file={file} shared={draft.shared.cover} />
                      <FadeText>{file.title || file.file.name}</FadeText>
                    </button>
                    <button type="button" className="draft-action" aria-label={pack.uiRemoveFromList} disabled={draft.busy} onClick={() => remove(id, [file.id])}><CloseIcon /></button>
                  </div>
                )}
              />
            </Folder>
          </Item>
        )
      })}
    </ul>
    <Dialog open={asking !== null} onOpenChange={(open) => !open && setAsking(null)}>
      <DialogContent className="ask-dialog" size="sm" closeLabel={pack.close} data-no-track-nav="">
        <DialogHeader>
          <DialogTitle>{pack.uploadFolderTitle}</DialogTitle>
          <DialogDescription>{pack.uploadCloseText}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setAsking(null)}>{pack.authCancel}</Button>
          <Button onClick={removeFolder}>{pack.uploadRemove}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </div>
      )}
    </AxisScroll>
  )
}
