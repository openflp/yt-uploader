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

    // без аккаунта окно занимает стартовый экран; для проверки заголовка убираем его стилем
    await expect(page.locator('.welcome')).toBeVisible()
    await page.addStyleTag({ content: '.welcome{display:none!important} #tpl-titlebar-tabs-host{display:block!important} #tpl-titlebar-menu-host,#tpl-titlebar-nav-host,#tpl-titlebar-panels-host{display:flex!important}' })

    const tabs = page.getByRole('tab')
    await expect(tabs).toHaveCount(1)
    // кнопки заголовка и «+» стоят на средней линии; название и крестик вкладки на 1,5px ниже
    const offsets = async (selector: string) => {
      const middle = (await page.locator('.cet-titlebar').boundingBox())!.height / 2
      return page.locator(selector).evaluateAll(
        (items, line) => items.map((item) => item.getBoundingClientRect()).map((box) => box.top + box.height / 2 - line),
        middle
      )
    }
    for (const shift of await offsets('.cet-titlebar button:not(.tab-close, .tab-name) svg')) expect(Math.abs(shift)).toBeLessThanOrEqual(0.5)
    for (const shift of await offsets('.tab-name .fade-text, .tab-name svg, .tab-close svg')) expect(Math.abs(shift - 1.5)).toBeLessThanOrEqual(0.5)
    // список вкладок стоит перед ними, «+» не налезает на правые кнопки
    const box = async (selector: string) => (await page.locator(selector).boundingBox())!
    const more = await box('.tab-more')
    expect((await box('.tab')).x).toBeGreaterThan(more.x + more.width)
    const plus = await box('.tab-new')
    expect((await box('#tpl-titlebar-panels-host')).x).toBeGreaterThanOrEqual(plus.x + plus.width)
    await page.locator('.tab-new').click()
    await expect(tabs).toHaveCount(2)
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
    await page.locator('.tab.active .tab-close').click()
    await expect(tabs).toHaveCount(1)

    // после сужения окна активная вкладка остаётся на виду
    for (let i = 0; i < 10; i += 1) await page.locator('.tab-new').click()
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]!.setSize(960, 600))
    await expect(page.locator('.tab.active')).toBeInViewport({ ratio: 0.99 })
    // кнопка перед вкладками открывает список всех вкладок
    await page.locator('.tab-more').click()
    await expect(page.getByRole('menuitem')).toHaveCount(await tabs.count())
    await page.keyboard.press('Escape')
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => undefined)
  }
})
