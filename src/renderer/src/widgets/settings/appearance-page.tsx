import { UI_SCALES, type ThemeChoice } from '@shared/types'
import { FONTS, setFont, useFont, type FontId } from '@/shared/lib/font'
import { setAppSetting, useAppSettings } from '@/shared/model/app-settings'
import { Picker } from '@/shared/ui/picker'
import { useI18n } from '@/shared/i18n'
import { SettingsGroup, SettingsRow } from './settings-ui'

export function AppearancePage() {
  const { pack } = useI18n()
  const app = useAppSettings()
  const font = useFont()
  return (
                      <section className="st-page">
                        <SettingsGroup>
                          <SettingsRow title={pack.settingsTheme}>
                            <span className="st-select">
                              <Picker
                                label={pack.settingsTheme}
                                value={app.settings.theme}
                                align="end"
                                items={[
                                  { value: 'system', label: pack.themeSystem },
                                  { value: 'light', label: pack.themeLight },
                                  { value: 'dark', label: pack.themeDark }
                                ]}
                                onChange={(value) => setAppSetting('theme', value as ThemeChoice)}
                              />
                            </span>
                          </SettingsRow>
                          <SettingsRow title={pack.settingsFont}>
                            <span className="st-select">
                              <Picker
                                label={pack.settingsFont}
                                value={font}
                                align="end"
                                items={FONTS.map((item) => ({ value: item.id, label: item.name || pack.fontSystem }))}
                                onChange={(value) => setFont(value as FontId)}
                              />
                            </span>
                          </SettingsRow>
                          <SettingsRow title={pack.settingsScale}>
                            <span className="st-select">
                              <Picker
                                label={pack.settingsScale}
                                value={String(app.settings.uiScale)}
                                align="end"
                                items={UI_SCALES.map((value) => ({ value: String(value), label: `${value}%` }))}
                                onChange={(value) => setAppSetting('uiScale', Number(value))}
                              />
                            </span>
                          </SettingsRow>
                        </SettingsGroup>
                      </section>
  )
}
