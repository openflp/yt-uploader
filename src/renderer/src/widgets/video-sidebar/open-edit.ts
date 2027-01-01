import { setBulk, useBulk, useEdits, type Edit } from '@/features/edit'
import { useTabs } from '@/features/tabs'

/** Открывает редактор во вкладке; уже открытый просто выбирается. */
export function openEdit(edit: Edit) {
  const open = Object.entries(useEdits.getState().edits).find(([, e]) => e.kind === edit.kind && e.accountId === edit.accountId && e.itemId === edit.itemId)
  if (open) return useTabs.getState().select(Number(open[0]))
  useTabs.getState().open(edit.kind)
  useEdits.getState().open(useTabs.getState().activeId, edit)
}

/** Вкладка массового редактирования: одна на аккаунт. */
export function openBulk(accountId: string) {
  const open = Object.entries(useBulk.getState().tabs).find(([, bulk]) => bulk.accountId === accountId)
  if (open) return useTabs.getState().select(Number(open[0]))
  useTabs.getState().open('bulk')
  setBulk(useTabs.getState().activeId, { accountId, running: false })
}

export function openNewPlaylist(accountId: string) {
  const form = { id: '', title: '', description: '', privacy: 'private' as const }
  openEdit({ kind: 'playlist', accountId, itemId: '', title: '', saved: form, form })
}
