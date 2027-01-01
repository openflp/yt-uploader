import { setAppSetting, useAppSettings } from '@/shared/model/app-settings'
import { useI18n } from '@/shared/i18n'
import { SettingsGroup, SwitchRow } from './settings-ui'

export function SystemPage() {
  const { pack } = useI18n()
  const app = useAppSettings()
  const hardwarePending = app.settings.hardwareAcceleration !== app.hardwareAccelerationLive
  const lowMemoryPending = app.settings.lowMemory !== app.lowMemoryLive
  return (
                      <section className="st-page">
                        <SettingsGroup title={pack.settingsWindow}>
                          <SwitchRow title={pack.settingsOnTop} hint={pack.settingsOnTopHint} on={app.settings.alwaysOnTop} onChange={(next) => setAppSetting('alwaysOnTop', next)} />
                          <SwitchRow title={pack.settingsRestore} hint={pack.settingsRestoreHint} on={app.settings.restoreBounds} onChange={(next) => setAppSetting('restoreBounds', next)} />
                        </SettingsGroup>
                        <SettingsGroup title={pack.settingsPerformance}>
                          <SwitchRow
                            title={pack.settingsHardware}
                            hint={hardwarePending ? pack.settingsHardwareRestart : pack.settingsHardwareHint}
                            on={app.settings.hardwareAcceleration}
                            onChange={(next) => setAppSetting('hardwareAcceleration', next)}
                          />
                          {app.efficiencySupported ? (
                            <SwitchRow
                              title={pack.settingsEfficiency}
                              hint={pack.settingsEfficiencyHint}
                              on={app.settings.efficiencyMode}
                              onChange={(next) => setAppSetting('efficiencyMode', next)}
                            />
                          ) : null}
                          <SwitchRow title={pack.settingsThrottle} hint={pack.settingsThrottleHint} on={app.settings.backgroundThrottling} onChange={(next) => setAppSetting('backgroundThrottling', next)} />
                          <SwitchRow
                            title={pack.settingsLowMemory}
                            hint={lowMemoryPending ? pack.settingsLowMemoryRestart : pack.settingsLowMemoryHint}
                            on={app.settings.lowMemory}
                            onChange={(next) => setAppSetting('lowMemory', next)}
                          />
                        </SettingsGroup>
                      </section>
  )
}
