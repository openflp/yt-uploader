import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createChannelLibrary } from '../../electron/services/youtube-library'

let dir: string
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'channel-')) })
afterEach(async () => { await rm(dir, { recursive: true, force: true }) })

describe('channel library', () => {
  it('подгружает страницы, берёт из кэша и забывает аккаунт', async () => {
    let calls = 0
    const request = (async (url: string) => {
      if (url.startsWith('https://i.ytimg.com/')) return new Response('jpg', { headers: { 'content-type': 'image/jpeg' } })
      calls++
      const second = url.includes('pageToken')
      return new Response(JSON.stringify({ items: [{ id: second ? 'b' : 'a', snippet: { title: 't', thumbnails: { default: { url: 'https://i.ytimg.com/vi/a/default.jpg' } } } }], nextPageToken: second ? undefined : 'p2' }))
    }) as typeof fetch
    const create = () => createChannelLibrary({ file: join(dir, 'c.json'), token: async () => 'x', spend: () => {}, request })
    await create().load('u', 'playlists', 'cached')
    const library = create()
    expect((await library.load('u', 'playlists', 'cached')).hasMore).toBe(true)
    expect(calls).toBe(1)
    const { items } = await library.load('u', 'playlists', 'more')
    expect(items).toHaveLength(2)
    expect(items[0]!.thumb).toBe(`data:image/jpeg;base64,${Buffer.from('jpg').toString('base64')}`)
    library.forget('u')
    await library.load('u', 'playlists', 'cached')
    expect(calls).toBe(3)
  })
})
