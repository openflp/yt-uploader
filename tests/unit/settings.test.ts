import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { dump, tempDir } from './helpers'

let dir = ''
vi.mock('electron', () => ({ app: { getPath: () => dir } }))

const file = () => join(dir, 'app-template.json')
const read = () => JSON.parse(readFileSync(file(), 'utf8'))
// модуль держит прочитанное в памяти, поэтому каждый «запуск» загружается заново
const start = () => import('../../electron/services/settings')

beforeEach(() => {
  dir = tempDir()
  vi.resetModules()
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

describe('настройки', () => {
  it('пишет версию схемы и не оставляет временных файлов', async () => {
    const settings = await start()
    settings.writeAppSettings({ theme: 'dark' })
    expect(read()).toMatchObject({ version: 1, app: { theme: 'dark' } })
    expect(dump(dir)).not.toContain('.tmp')
  })

  it('переносит файл без версии и сохраняет копию', async () => {
    const old = JSON.stringify({ app: { theme: 'light' }, bounds: { x: 1, y: 2, width: 3, height: 4, maximized: false } })
    writeFileSync(file(), old)
    const settings = await start()
    settings.writeAppSettings({ alwaysOnTop: true })
    expect(read()).toMatchObject({ version: 1, app: { theme: 'light', alwaysOnTop: true }, bounds: { width: 3 } })
    expect(readFileSync(`${file()}.v0.bak`, 'utf8')).toBe(old)
  })

  it('повреждённый файл не мешает запуску и остаётся в копии', async () => {
    writeFileSync(file(), '{"app":')
    const settings = await start()
    expect(settings.readAppSettings().theme).toBe('system')
    expect(readFileSync(`${file()}.broken`, 'utf8')).toBe('{"app":')
    expect(existsSync(file())).toBe(true)
  })

  it('перед записью поверх файла новой версии делает копию', async () => {
    writeFileSync(file(), JSON.stringify({ version: 9, app: { theme: 'dark' } }))
    const settings = await start()
    expect(settings.readAppSettings().theme).toBe('dark')
    expect(existsSync(`${file()}.v9.bak`)).toBe(true)
  })
})
