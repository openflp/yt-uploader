import { toast } from '@/components/ui/toast'
import { useNotices } from '@/widgets/right-panel/model'
import { getPack, tr } from '@/shared/i18n'

export function notify({ kind, text }: { kind: 'ok' | 'err'; text: string }): void {
  const description = tr(text)
  useNotices.getState().push(kind, description)
  toast.add({ title: kind === 'err' ? getPack().failed : getPack().done, description, type: kind === 'err' ? 'error' : 'success' })
}
