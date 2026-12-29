import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { CHUNK, uploadVideo } from '../../electron/services/youtube-upload'

it('грузит файл по частям', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'up-')), 'v.mp4')
  writeFileSync(file, Buffer.alloc(CHUNK + 10))
  const ranges: string[] = []
  const request = (async (_url: string, init: RequestInit) => {
    if (init.method === 'POST') return new Response(null, { headers: { location: 'https://www.googleapis.com/session' } })
    ranges.push((init.headers as Record<string, string>)['content-range']!)
    return ranges.length === 1
      ? new Response(null, { status: 308, headers: { range: `bytes=0-${CHUNK - 1}` } })
      : Response.json({ id: 'vid' })
  }) as typeof fetch
  const id = await uploadVideo({ file, meta: { accountId: 'UC1', title: 't', description: '', privacy: 'private', forKids: false, tags: [], playlistId: '', captionLang: 'ru', publishAt: '' }, token: async () => 'a', onProgress: () => {}, signal: new AbortController().signal, request })
  expect(id).toBe('vid')
  expect(ranges[1]).toBe(`bytes ${CHUNK}-${CHUNK + 9}/${CHUNK + 10}`)
})
