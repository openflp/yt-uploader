import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { createIpcHandle, isAppUrl, isTrustedSender } from '../../electron/services/ipc'
import { assertBoolean, assertLocale, assertNone } from '../../electron/services/validate'
import { IPC } from '../../shared/types'

const indexFile = resolve('out/renderer/index.html')
const page = { indexFile }
const appUrl = pathToFileURL(indexFile).href
const contents = {} as never
const event = (url: string, { sender = contents, parent = null as object | null } = {}) => ({ sender, senderFrame: { url, parent } }) as never

describe('отправитель IPC', () => {
  it('принимает только главный фрейм своей страницы в своём окне', () => {
    expect(isTrustedSender(event(`${appUrl}?safe=1#x`), contents, page)).toBe(true)
    expect(isTrustedSender(event('https://example.com/'), contents, page)).toBe(false)
    expect(isTrustedSender(event(pathToFileURL(resolve('evil.html')).href), contents, page)).toBe(false)
    expect(isTrustedSender(event(appUrl, { parent: {} }), contents, page)).toBe(false)
    expect(isTrustedSender(event(appUrl, { sender: {} as never }), contents, page)).toBe(false)
    expect(isTrustedSender(event(appUrl), undefined, page)).toBe(false)
  })

  it('в разработке сверяет origin dev-сервера', () => {
    const dev = { devUrl: 'http://localhost:5173', indexFile }
    expect(isAppUrl('http://localhost:5173/index.html', dev)).toBe(true)
    expect(isAppUrl('http://localhost:5174/', dev)).toBe(false)
  })
})

describe('обработчик IPC', () => {
  const setup = (trusted: boolean) => {
    const run = vi.fn(() => true)
    let listener: (event: never, value: unknown) => unknown = () => undefined
    const handle = createIpcHandle({ handle: (_channel, fn) => void (listener = fn as typeof listener) }, () => trusted)
    handle(IPC.setFullScreen, assertBoolean, run)
    return { run, call: (value: unknown) => listener({} as never, value) }
  }

  it('не выполняет действие для чужого отправителя и неверного входа', () => {
    const stranger = setup(false)
    expect(() => stranger.call(true)).toThrow()
    const own = setup(true)
    expect(() => own.call('yes')).toThrow()
    expect(stranger.run).not.toHaveBeenCalled()
    expect(own.run).not.toHaveBeenCalled()
    expect(own.call(false)).toBe(true)
  })

  it('разбор входа строгий', () => {
    expect(() => assertNone(1)).toThrow()
    expect(() => assertLocale('de')).toThrow()
  })
})
