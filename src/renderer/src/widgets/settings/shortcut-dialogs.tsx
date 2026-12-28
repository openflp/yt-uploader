import { formatChord, resetShortcuts, setShortcut } from '@/features/settings'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/shared/ui/dialog'
import { notify } from '@/shared/lib/notify'
import { useI18n } from '@/shared/i18n'
import { LABEL } from './settings-model'
import type { Conflict } from './use-shortcut-capture'

export function ShortcutDialogs({ conflict, setConflict, confirmShortcutReset, setConfirmShortcutReset }: {
  conflict: Conflict; setConflict: (value: Conflict) => void; confirmShortcutReset: boolean; setConfirmShortcutReset: (value: boolean) => void
}) {
  const { pack } = useI18n()
  return (
    <>
    <Dialog open={conflict !== null} onOpenChange={(next) => { if (!next) setConflict(null) }}>
      <DialogContent className="ask-dialog" size="md" closeLabel={pack.close} data-no-track-nav="" onOpenAutoFocus={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{pack.settingsShortcutConflict}</DialogTitle>
          <DialogDescription>
            {conflict
              ? pack.settingsShortcutConflictBody(
                  formatChord(conflict.chord),
                  conflict.others.map((id) => String(pack[LABEL[id]])).join(', ')
                )
              : ''}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <button type="button" className="btn" onClick={() => setConflict(null)}>
            <span>{pack.cancel}</span>
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              if (!conflict) return
              setShortcut(conflict.id, conflict.chord)
              setConflict(null)
            }}
          >
            <span>{pack.settingsShortcutReplace}</span>
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={confirmShortcutReset} onOpenChange={setConfirmShortcutReset}>
      <DialogContent className="ask-dialog" size="md" closeLabel={pack.close} data-no-track-nav="" onOpenAutoFocus={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{pack.settingsShortcutResetTitle}</DialogTitle>
          <DialogDescription>{pack.settingsShortcutResetBody}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <button type="button" className="btn" onClick={() => setConfirmShortcutReset(false)}>
            <span>{pack.cancel}</span>
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              resetShortcuts()
              setConfirmShortcutReset(false)
              notify({ kind: 'ok', text: pack.settingsShortcutsReset })
            }}
          >
            <span>{pack.settingsShortcutReset}</span>
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  )
}
