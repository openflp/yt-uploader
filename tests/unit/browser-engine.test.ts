import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createBrowserData, toAddress } from '../../electron/services/browser-data'

describe('поиск и закладки', () => {
  it('ищет в выбранной системе, а адрес открывает как есть', () => {
    expect(toAddress('кот', 'duckduckgo')).toBe(`https://duckduckgo.com/?q=${encodeURIComponent('кот')}`)
    expect(toAddress('example.com', 'bing')).toBe('https://example.com/')
  })

  it('переименовывает закладку и помнит поисковую систему', () => {
    const file = join(tmpdir(), `browser-${process.pid}-${Date.now()}.json`)
    const data = createBrowserData(file)
    data.toggleBookmark('https://example.com/', 'Старое')
    data.rename('https://example.com/', 'Новое')
    data.setEngine('yandex')
    const again = createBrowserData(file).snapshot()
    expect(again.bookmarks[0]?.title).toBe('Новое')
    expect(again.engine).toBe('yandex')
  })
})
