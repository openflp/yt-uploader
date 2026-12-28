import { DEFAULT_APP_SETTINGS } from '../shared/types'
const known: Record<string, any> = {
  platform: 'win32', installLocale: 'ru',
  getAppSettings: async () => ({ settings: DEFAULT_APP_SETTINGS, hardwareAccelerationLive: true, lowMemoryLive: false, efficiencySupported: false }),
  appVersion: async () => '0.1.0'
}
;(window as any).appApi = new Proxy(known, { get: (t, k: string) => k in t ? t[k] : /^on[A-Z]/.test(k) ? () => () => {} : async () => undefined })
document.body.insertAdjacentHTML('afterbegin', '<div class="cet-titlebar cet-windows" style="height:34px;position:relative;flex:none;display:flex"><div class="cet-icon"></div></div>')
