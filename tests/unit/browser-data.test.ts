import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { chromeUserAgent, createBrowserData, freeName, toAddress } from '../../electron/services/browser-data'
import { tempDir } from './helpers'

describe('браузер', () => {
  it('убирает из user-agent имена Electron и приложения', () => {
    const head = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko)'
    expect(chromeUserAgent(`${head} YT Uploader/0.1.0 Chrome/140.0.0.0 Electron/45.8.2 Safari/537.36`)).toBe(`${head} Chrome/140.0.0.0 Safari/537.36`)
    expect(chromeUserAgent('other')).toBe('other')
  })
  it('отличает адрес от поискового запроса', () => {
    expect(toAddress('example.com/a b')).toBe('https://www.google.com/search?q=example.com%2Fa%20b')
    expect(toAddress('example.com')).toBe('https://example.com/')
    expect(toAddress('http://localhost:3000/x')).toBe('http://localhost:3000/x')
    expect(toAddress('javascript:alert(1)')).toBe('https://www.google.com/search?q=javascript%3Aalert(1)')
    expect(toAddress('file:///etc/passwd')).toContain('/search?q=')
    expect(toAddress('  ')).toBeNull()
  })
  it('не даёт имени файла выйти из папки и не перезаписывает', () => {
    expect(freeName('d', '../../evil.exe', () => false)).toBe(join('d', 'evil.exe'))
    expect(freeName('d', 'a.txt', (path) => path === join('d', 'a.txt'))).toBe(join('d', 'a (1).txt'))
  })
  it('хранит закладки и историю между запусками без путей файлов наружу', () => {
    const file = join(tempDir(), 'browser.json')
    const first = createBrowserData(file, () => 1)
    first.visit('https://a.example/', 'A')
    first.visit('https://a.example/', '')
    first.visit('file:///x', 'x')
    first.toggleBookmark('https://a.example/', 'A')
    first.download({ id: '1', path: 'secret/path', name: 'f', url: 'https://a.example/f', received: 1, total: 2, state: 'progress' })
    const data = createBrowserData(file).snapshot()
    expect(data.history).toEqual([{ url: 'https://a.example/', title: 'A', at: 1 }])
    expect(data.bookmarks).toEqual([{ url: 'https://a.example/', title: 'A' }])
    expect(data.downloads).toEqual([{ id: '1', name: 'f', url: 'https://a.example/f', received: 1, total: 2, state: 'failed' }])
  })
})
