import { describe, expect, it } from 'vitest'
import { changeItems, savePlaylist } from '../../electron/services/youtube-playlist'
import { assertPlaylistSave } from '../../electron/services/validate'

const playlist = { id: '', title: 't', description: 'd', privacy: 'private' as const }

describe('плейлисты', () => {
  it('создаёт через POST, а при изменении сохраняет язык', async () => {
    const sent: { method: string; body: { snippet: { defaultLanguage?: string } } }[] = []
    const request = (async (_url: string, init?: RequestInit) => {
      if (init?.body) sent.push({ method: init.method!, body: JSON.parse(init.body as string) })
      return new Response(JSON.stringify(init?.body ? { id: 'p' } : { items: [{ id: 'p', snippet: { title: 'x', defaultLanguage: 'ru' }, status: { privacyStatus: 'public' } }] }))
    }) as typeof fetch
    expect(await savePlaylist('t', playlist, request)).toBe('p')
    await savePlaylist('t', { ...playlist, id: 'p' }, request)
    expect(sent.map((s) => s.method)).toEqual(['POST', 'PUT'])
    expect(sent[1]!.body.snippet.defaultLanguage).toBe('ru')
  })

  it('переставляет запись на новое место', async () => {
    let body: unknown
    const request = (async (_url: string, init?: RequestInit) => {
      body = JSON.parse(init!.body as string)
      return new Response(JSON.stringify({ id: 'i' }))
    }) as typeof fetch
    await changeItems('t', { accountId: 'u', id: 'p', action: 'move', itemId: 'i', videoId: 'v', position: 0 }, request)
    expect(body).toMatchObject({ id: 'i', snippet: { playlistId: 'p', position: 0 } })
  })

  it('не принимает пустое название', () => {
    expect(() => assertPlaylistSave({ accountId: 'u', playlist: { ...playlist, title: ' ' } })).toThrow('video/bad-meta')
  })
})
