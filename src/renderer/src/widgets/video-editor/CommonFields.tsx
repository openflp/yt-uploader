import { useEdits, type AnyForm, type EditForm } from '@/features/edit'
import { useI18n } from '@/shared/i18n'
import { Input } from '@/shared/ui/input'
import { Field } from '@/shared/ui/page-layout'
import { Picker } from '@/shared/ui/picker'
import { Textarea } from '@/shared/ui/textarea'

interface Props { tabId: number; form: AnyForm; busy: boolean }

/** Название и описание: есть и у видео, и у плейлиста. */
export function CommonFields({ tabId, form, busy, titleLimit }: Props & { titleLimit: number }) {
  const { pack } = useI18n()
  const { change } = useEdits.getState()
  return (
    <>
      <Field label={pack.uploadName}><div className="fld"><Input variant="bare" aria-label={pack.uploadName} maxLength={titleLimit} disabled={busy} value={form.title} onChange={(e) => change(tabId, { title: e.target.value })} /></div></Field>
      <Field label={pack.uploadDescription}><div className="fld pl-text"><Textarea variant="bare" aria-label={pack.uploadDescription} disabled={busy} value={form.description} onChange={(e) => change(tabId, { description: e.target.value })} /></div></Field>
    </>
  )
}

export function PrivacyField({ tabId, form, busy }: Props) {
  const { pack } = useI18n()
  const { change } = useEdits.getState()
  return (
    <Field label={pack.uploadPrivacy}>
      <div className="flex"><Picker label={pack.uploadPrivacy} disabled={busy} value={form.privacy} onChange={(privacy) => change(tabId, { privacy: privacy as EditForm['privacy'] })} items={[{ value: 'private', label: pack.uploadPrivate }, { value: 'unlisted', label: pack.uploadUnlisted }, { value: 'public', label: pack.uploadPublic }]} /></div>
    </Field>
  )
}
