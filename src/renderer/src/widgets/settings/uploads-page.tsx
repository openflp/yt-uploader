import { setUploadDefaults, usePrefs, type UploadDefaults } from '@/features/settings'
import { useI18n } from '@/shared/i18n'
import { Input } from '@/shared/ui/input'
import { Picker } from '@/shared/ui/picker'
import { Textarea } from '@/shared/ui/textarea'
import { SettingsGroup, SettingsRow, SwitchRow } from './settings-ui'

export function UploadsPage() {
  const { pack } = useI18n()
  const { upload } = usePrefs()
  return (
    <section className="st-page">
      <SettingsGroup title={pack.uploadDefaults}>
        <SettingsRow title={pack.uploadPrivacy} hint={pack.uploadDefaultsHint}>
          <span className="st-select">
            <Picker label={pack.uploadPrivacy} value={upload.privacy} align="end" onChange={(privacy) => setUploadDefaults({ privacy: privacy as UploadDefaults['privacy'] })} items={[{ value: 'private', label: pack.uploadPrivate }, { value: 'unlisted', label: pack.uploadUnlisted }, { value: 'public', label: pack.uploadPublic }]} />
          </span>
        </SettingsRow>
        <SwitchRow title={pack.uploadForKids} hint={pack.uploadDefaultsHint} on={upload.forKids} onChange={(forKids) => setUploadDefaults({ forKids })} />
        <SettingsRow title={pack.uploadTags} stack>
          <div className="fld"><Input variant="bare" aria-label={pack.uploadTags} value={upload.tags} onChange={(event) => setUploadDefaults({ tags: event.target.value })} /></div>
        </SettingsRow>
        <SettingsRow title={pack.uploadDescription} stack>
          <div className="fld"><Textarea variant="bare" aria-label={pack.uploadDescription} value={upload.description} onChange={(event) => setUploadDefaults({ description: event.target.value })} /></div>
        </SettingsRow>
      </SettingsGroup>
    </section>
  )
}
