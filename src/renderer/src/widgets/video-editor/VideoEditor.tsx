import { useEdits, type EditForm } from '@/features/edit'
import { useI18n } from '@/shared/i18n'
import { Input } from '@/shared/ui/input'
import { Field } from '@/shared/ui/page-layout'
import { Picker } from '@/shared/ui/picker'
import { Switch } from '@/shared/ui/switch'
import type { VideoDetails } from '@shared/types'
import { CommonFields, PrivacyField } from './CommonFields'
import { EditorFrame } from './EditorFrame'

const toForm = ({ tags, ...video }: VideoDetails): EditForm => ({ ...video, tags: tags.join(', ') })

/** Изменение и удаление своего видео во вкладке. */
export function VideoEditor({ tabId }: { tabId: number }) {
  const { pack } = useI18n()
  const { change } = useEdits.getState()

  return (
    <EditorFrame
      tabId={tabId}
      load={async ({ accountId, itemId }) => toForm(await window.appApi.getVideo({ accountId, id: itemId }))}
      save={async ({ accountId }, draft) => {
        const form = draft as EditForm
        const video: VideoDetails = { ...form, tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean) }
        await window.appApi.saveVideo({ accountId, video })
        return toForm(video)
      }}
      remove={({ accountId, itemId }) => window.appApi.deleteVideo({ accountId, id: itemId })}
      url={(id) => `https://www.youtube.com/watch?v=${id}`}
      deleteTitle={pack.editDeleteTitle}
      deleteText={pack.editDeleteText}
      fields={(draft, busy) => {
        const form = draft as EditForm
        const toggle = (label: string, key: 'forKids' | 'embeddable' | 'publicStatsViewable') => (
          <label className="flex items-center justify-between gap-2">
            {label}
            <Switch variant="bare" className="st-switch" disabled={busy} checked={form[key]} onCheckedChange={(value) => change(tabId, { [key]: value })} />
          </label>
        )
        return {
          main: (
            <>
              <CommonFields tabId={tabId} form={form} busy={busy} titleLimit={100} />
              <Field label={pack.uploadTags}><div className="fld"><Input variant="bare" aria-label={pack.uploadTags} disabled={busy} value={form.tags} onChange={(e) => change(tabId, { tags: e.target.value })} /></div></Field>
            </>
          ),
          side: (
            <>
              <PrivacyField tabId={tabId} form={form} busy={busy} />
              {form.publishAt && form.privacy === 'private' && <small className="opacity-60">{pack.uploadSchedule}: {new Date(form.publishAt).toLocaleString()}</small>}
              <Field label={pack.editLicense}><div className="flex"><Picker label={pack.editLicense} disabled={busy} value={form.license} onChange={(license) => change(tabId, { license: license as EditForm['license'] })} items={[{ value: 'youtube', label: pack.editLicenseStandard }, { value: 'creativeCommon', label: 'Creative Commons' }]} /></div></Field>
              {toggle(pack.uploadForKids, 'forKids')}
              {toggle(pack.editEmbeddable, 'embeddable')}
              {toggle(pack.editStats, 'publicStatsViewable')}
            </>
          )
        }
      }}
    />
  )
}
