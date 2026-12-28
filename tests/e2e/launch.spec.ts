import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { _electron, expect, test } from '@playwright/test'

test('приложение запускается, IPC отвечает, настройки пишутся', async () => {
  const userData = mkdtempSync(join(tmpdir(), 'yt-e2e-'))
  // Песочницу не отключаем: на Linux раннеру нужен chrome-sandbox с SUID (см. ci.yml).
  const app = await _electron.launch({ args: ['.', `--user-data-dir=${userData}`] })
  try {
    const page = await app.firstWindow()
    await expect(page.locator('#root > *').first()).toBeVisible()
    expect(await page.evaluate(() => window.appApi.appVersion())).toMatch(/^\d+\.\d+\.\d+/)
    await page.evaluate(() => window.appApi.setAppSettings({ theme: 'dark' }))
    const saved = JSON.parse(readFileSync(join(userData, 'app-template.json'), 'utf8'))
    expect(saved).toMatchObject({ version: 1, app: { theme: 'dark' } })
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => undefined)
  }
})
