import { describe, expect, it } from 'vitest'
import { createYouTubeAuth, parseClientJson } from '../../electron/services/youtube-auth'

const CLIENT = JSON.stringify({ installed: { client_id: 'cid', client_secret: 'csecret' } })

function setup(idToken?: string, answers: () => boolean = () => true) {
  const store = new Map<string, string>()
  const secrets = {
    persistent: async () => true,
    allowWeak: () => {},
    set: async (k: string, v: string) => (store.set(k, v), 'disk' as const),
    get: async (k: string) => store.get(k) ?? null,
    delete: (k: string) => void store.delete(k)
  }
  const fake = (async (url: string) =>
    url.includes('/token') ? Response.json({ access_token: 'a', refresh_token: 'r', id_token: idToken })
      : url.includes('/channels') ? Response.json({ items: [{ id: 'UC1', snippet: { title: 'Ch' } }] })
        : Response.json({})) as typeof fetch
  const openExternal = async (url: string) => {
    if (!answers()) return // вкладку закрыли, ответа не будет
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

  it('берёт email из id_token', async () => {
    const { auth } = setup(`h.${Buffer.from(JSON.stringify({ email: 'me@example.com' })).toString('base64url')}.s`)
    await auth.importClient(CLIENT)
    expect((await auth.signIn()).email).toBe('me@example.com')
  })
  it('меняет client id только вместе с отключением аккаунтов', async () => {
    const { auth } = setup()
    await auth.importClient(CLIENT)
    await auth.signIn()
    const other = CLIENT.replace('cid', 'other')
    await expect(auth.importClient(other)).rejects.toThrow('auth/has-accounts')
    expect(await auth.clientId()).toBe('cid')
    const dropped: string[] = []
    await auth.importClient(other, async (ids) => void dropped.push(...ids))
    expect(dropped).toEqual(['UC1'])
    expect(await auth.clientId()).toBe('other')
  })
  it('новый вход заменяет тот, что ещё ждёт браузер', async () => {
    let opened = 0
    let ready = () => {}
    const waiting = new Promise<void>((done) => { ready = done })
    const { auth } = setup(undefined, () => (++opened === 1 ? (ready(), false) : true))
    await auth.importClient(CLIENT)
    const first = expect(auth.signIn()).rejects.toThrow('auth/cancelled')
    await waiting
    expect((await auth.signIn()).id).toBe('UC1')
    await first
  })
})
