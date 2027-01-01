import { describe, expect, it } from 'vitest'
import { patchVideo, getVideo, saveVideo } from '../../electron/services/youtube-video'
import { assertVideoSave } from '../../electron/services/validate'

const item = { snippet: { title: 'old', categoryId: '10', defaultLanguage: 'ru' }, status: { privacyStatus: 'private', publishAt: '2999-01-01T00:00:00Z', embeddable: true } }

describe('редактирование видео', () => {
  it('сохраняет поля, которых нет в форме', async () => {
    let sent: { snippet: object; status: object } | undefined
    const request = (async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') sent = JSON.parse(init.body as string)
      return new Response(JSON.stringify({ items: [item] }))
    }) as typeof fetch
    const video = await getVideo('t', 'abc', request)
    await saveVideo('t', { ...video, title: 'new' }, request)
    expect(sent!.snippet).toMatchObject({ title: 'new', categoryId: '10', defaultLanguage: 'ru' })
    expect(sent!.status).toMatchObject({ embeddable: true, publishAt: '2999-01-01T00:00:00Z' })
    await saveVideo('t', { ...video, privacy: 'public' }, request)
    expect(sent!.status).not.toHaveProperty('publishAt')
  })

  it('передаёт причину отказа и проверяет вход', async () => {
    const request = (async () => new Response(JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }] } }), { status: 403 })) as typeof fetch
    await expect(getVideo('t', 'abc', request)).rejects.toThrow('video/failed quotaExceeded')
    expect(() => assertVideoSave({ accountId: 'u', video: { id: 'abc', title: '<' } })).toThrow('video/bad-meta')
  })
})

describe('массовое изменение', () => {
  const request = (bodies: unknown[]) => (async (_url: string, init?: RequestInit) => {
    if (init?.body) bodies.push(JSON.parse(init.body as string))
    return new Response(JSON.stringify({ items: [{ snippet: { title: 't', tags: ['Old', 'keep'], categoryId: '1' }, status: { privacyStatus: 'private' } }] }))
  }) as typeof fetch

  it('меняет теги без учёта регистра и не трогает доступ', async () => {
    const bodies: unknown[] = []
    await patchVideo('t', { accountId: 'u', id: 'v', addTags: ['new', 'KEEP'], removeTags: ['old'] }, () => {}, request(bodies))
    expect(bodies[0]).toMatchObject({ snippet: { tags: ['keep', 'new'] }, status: { privacyStatus: 'private' } })
  })

  it('не пишет, если менять нечего', async () => {
    const bodies: unknown[] = []
    expect(await patchVideo('t', { accountId: 'u', id: 'v', privacy: 'private', addTags: [], removeTags: [] }, () => {}, request(bodies))).toBeNull()
    expect(bodies).toHaveLength(0)
  })
})
