import { describe, expect, it } from 'vitest'
import { createYouTubeAuth, parseClientJson } from '../../electron/services/youtube-auth'

const CLIENT = JSON.stringify({ installed: { client_id: 'cid', client_secret: 'csecret' } })

function setup() {
  const store = new Map<string, string>()
  const secrets = {
    persistent: async () => true,
    allowWeak: () => {},
    set: async (k: string, v: string) => (store.set(k, v), 'disk' as const),
    get: async (k: string) => store.get(k) ?? null,
    delete: (k: string) => void store.delete(k)
  }
  const fake = (async (url: string) =>
    url.includes('/token') ? Response.json({ access_token: 'a', refresh_token: 'r' })
      : url.includes('/channels') ? Response.json({ items: [{ id: 'UC1', snippet: { title: 'Ch' } }] })
        : Response.json({})) as typeof fetch
  const openExternal = async (url: string) => {
    const q = new URL(url).searchParams
    const back = q.get('redirect_uri')!
    expect((await fetch(`${back}?code=x&state=wrong`)).status).toBe(400)
    await fetch(`${back}?code=x&state=${q.get('state')}`)
  }
  return { store, auth: createYouTubeAuth({ secrets, openExternal, fetch: fake }) }
}

describe('youtube auth', () => {
  it('отклоняет не тот JSON', () => {
    expect(() => parseClientJson('{"web":{}}')).toThrow('auth/bad-client-file')
  })
  it('вход и выход', async () => {
    const { auth, store } = setup()
    await auth.importClient(CLIENT)
    expect(await auth.signIn()).toEqual({ id: 'UC1', title: 'Ch' })
    expect(await auth.accounts()).toEqual([{ id: 'UC1', title: 'Ch', active: true }])
    await expect(auth.setActive('UC2')).rejects.toThrow('auth/reauth')
    expect(await auth.signOut('UC1')).toEqual({ revoked: true })
    expect(store.has('token_UC1')).toBe(false)
    expect(await auth.accounts()).toEqual([])
  })
})
