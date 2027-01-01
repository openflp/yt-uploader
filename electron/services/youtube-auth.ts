import { createHash, randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import type { Account } from '@shared/types'
import { authPage, type AuthPageText } from './auth-page'
import type { createSecretStore } from './secrets'
import { fetchImage } from './remote-image'

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke'
const CHANNELS_URL = 'https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true'
// force-ssl нужен для субтитров
const SCOPE = 'openid email https://www.googleapis.com/auth/youtube https://www.googleapis.com/auth/youtube.force-ssl'
const TIMEOUT_MS = 5 * 60_000

interface Client { clientId: string; clientSecret: string }
interface Deps {
  secrets: ReturnType<typeof createSecretStore>
  openExternal: (url: string) => Promise<void>
  fetch?: typeof fetch
  pageText?: (ok: boolean) => AuthPageText
}

/** OAuth JSON типа «Desktop app» из Google Cloud Console. */
export function parseClientJson(text: string): Client {
  if (text.length > 16_384) throw new Error('auth/bad-client-file')
  let data: { installed?: { client_id?: unknown; client_secret?: unknown } }
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('auth/bad-client-file')
  }
  const { client_id: id, client_secret: secret } = data?.installed ?? {}
  if (typeof id !== 'string' || typeof secret !== 'string' || !id || !secret) throw new Error('auth/bad-client-file')
  return { clientId: id, clientSecret: secret }
}

/** Ждёт один ответ Google на 127.0.0.1; запросы с чужим state игнорируются. */
async function loopback(state: string, page: (ok: boolean) => string) {
  const server = createServer()
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const address = server.address() as { port: number }
  const code = new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('auth/timeout')), TIMEOUT_MS)
    server.on('request', (request, response) => {
      const url = new URL(request.url ?? '/', 'http://127.0.0.1')
      if (url.searchParams.get('state') !== state) return void response.writeHead(400).end()
      clearTimeout(timer)
      const value = url.searchParams.get('code')
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', connection: 'close' }).end(page(Boolean(value)))
      if (value) resolve(value)
      else reject(new Error('auth/denied'))
    })
    server.on('close', () => clearTimeout(timer))
  })
  let cancel = () => {}
  const cancelled = new Promise<never>((_, reject) => { cancel = () => reject(new Error('auth/cancelled')) })
  const result = Promise.race([code, cancelled])
  result.catch(() => {})
  code.catch(() => {}) // ошибка дойдёт до вызывающего через await
  return { redirectUri: `http://127.0.0.1:${address.port}`, code: result, cancel, close: () => void server.close() }
}

/** email из id_token; он пришёл напрямую от Google по TLS, поэтому подпись не проверяется. */
function emailOf(idToken?: string): string {
  try {
    const { email } = JSON.parse(Buffer.from(idToken!.split('.')[1]!, 'base64url').toString()) as { email?: unknown }
    return typeof email === 'string' ? email : ''
  } catch {
    return ''
  }
}

export function createYouTubeAuth({ secrets, openExternal, fetch: request = fetch, pageText = () => ({ title: 'YT Uploader', text: '' }) }: Deps) {
  let busy = false
  /** Задан, только пока вход ждёт ответа из браузера: такое ожидание можно прервать. */
  let abort: (() => void) | undefined
  let settled: Promise<void> = Promise.resolve()

  const read = async <T>(key: string): Promise<T | null> => {
    const raw = await secrets.get(key)
    return raw ? (JSON.parse(raw) as T) : null
  }
  const client = async (): Promise<Client> => {
    const value = await read<Client>('client')
    if (!value) throw new Error('auth/no-client')
    return value
  }
  const stored = async (): Promise<Account[]> => (await read<Account[]>('accounts')) ?? []
  const accounts = async (): Promise<Account[]> => {
    const list = await stored()
    const chosen = await read<string>('active')
    const active = list.some((a) => a.id === chosen) ? chosen : list[0]?.id
    return list.map((a) => ({ ...a, active: a.id === active }))
  }

  const token = async (params: Record<string, string>) => {
    const { clientId, clientSecret } = await client()
    const response = await request(TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params })
    })
    const data = (await response.json()) as { access_token?: string; refresh_token?: string; id_token?: string; error?: string }
    // invalid_grant: токен отозван или истёк (в режиме Testing живёт 7 дней)
    if (data.error === 'invalid_grant') throw new Error('auth/reauth')
    if (!response.ok || !data.access_token) throw new Error('auth/token')
    return { access: data.access_token, refresh: data.refresh_token, idToken: data.id_token }
  }

  return {
    accounts,
    cancel: (): void => abort?.(),
    async setActive(id: string): Promise<void> {
      if (!(await stored()).some((a) => a.id === id)) throw new Error('auth/reauth')
      await secrets.set('active', JSON.stringify(id))
    },
    /** false: без keyring всё живёт только до перезапуска. */
    persistent: (): Promise<boolean> => secrets.persistent(),
    async allowWeak(): Promise<void> {
      secrets.allowWeak()
      const keys = ['client', 'accounts', 'active', ...(await stored()).map((a) => `token_${a.id}`)]
      for (const key of keys) {
        const value = await secrets.get(key)
        if (value !== null) await secrets.set(key, value)
      }
    },
    /** Пустая строка: клиент ещё не импортирован. client id не секрет, secret наружу не отдаётся. */
    clientId: async (): Promise<string> => (await read<Client>('client'))?.clientId ?? '',
    /** beforeReplace отключает аккаунты старого клиента; без него смена при аккаунтах запрещена. */
    async importClient(text: string, beforeReplace?: (ids: string[]) => Promise<void>): Promise<void> {
      const next = parseClientJson(text)
      const current = await read<Client>('client')
      const ids = (await stored()).map((a) => a.id)
      // токены привязаны к клиенту: со сменой клиента старые аккаунты перестали бы работать
      if (current && current.clientId !== next.clientId && ids.length) {
        if (!beforeReplace) throw new Error('auth/has-accounts')
        await beforeReplace(ids)
      }
      await secrets.set('client', JSON.stringify(next))
    },
    async signIn(): Promise<Account> {
      // вкладку браузера могли закрыть: новый вход заменяет ожидающий, а не упирается в него на 5 минут
      while (busy) {
        if (!abort) throw new Error('auth/busy')
        abort()
        await settled
      }
      busy = true
      let finish = () => {}
      settled = new Promise((done) => { finish = done })
      let server: Awaited<ReturnType<typeof loopback>> | undefined
      try {
        const { clientId } = await client()
        const state = randomBytes(16).toString('base64url')
        const verifier = randomBytes(32).toString('base64url')
        server = await loopback(state, (ok) => authPage(pageText(ok), ok))
        const query = new URLSearchParams({
          client_id: clientId, redirect_uri: server.redirectUri, response_type: 'code', scope: SCOPE, state,
          code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
          access_type: 'offline', prompt: 'consent select_account'
        })
        abort = server.cancel
        await openExternal(`${AUTH_URL}?${query}`)
        const code = await server.code
        abort = undefined
        const tokens = await token({ grant_type: 'authorization_code', code, code_verifier: verifier, redirect_uri: server.redirectUri })
        if (!tokens.refresh) throw new Error('auth/token')
        const response = await request(CHANNELS_URL, { headers: { authorization: `Bearer ${tokens.access}` } })
        const data = (await response.json()) as { items?: { id: string; snippet: { title: string; thumbnails?: { default?: { url?: string } } } }[]; error?: { errors?: { reason?: string }[] } }
        const channel = data.items?.[0]
        if (!response.ok || !channel) throw new Error(`auth/no-channel ${data.error?.errors?.[0]?.reason ?? response.status}`)
        const avatar = await fetchImage(channel.snippet.thumbnails?.default?.url, request)
        const email = emailOf(tokens.idToken)
        const account: Account = { id: channel.id, title: channel.snippet.title, ...(avatar && { avatar }), ...(email && { email }) }
        await secrets.set(`token_${account.id}`, JSON.stringify(tokens.refresh))
        await secrets.set('accounts', JSON.stringify([...(await stored()).filter((a) => a.id !== account.id), account]))
        return account
      } finally {
        abort = undefined
        server?.close()
        busy = false
        finish()
      }
    },
    /** Только для main: в renderer токен не отдаётся. */
    async accessToken(id: string): Promise<string> {
      const refresh = await read<string>(`token_${id}`)
      if (!refresh) throw new Error('auth/reauth')
      return (await token({ grant_type: 'refresh_token', refresh_token: refresh })).access
    },
    /** Локальные данные удаляются, даже если отозвать не удалось (нет сети). */
    async signOut(id: string): Promise<{ revoked: boolean }> {
      const refresh = await read<string>(`token_${id}`)
      let revoked = false
      if (refresh) {
        try {
          revoked = (await request(REVOKE_URL, { method: 'POST', body: new URLSearchParams({ token: refresh }) })).ok
        } catch {
          revoked = false
        }
      }
      secrets.delete(`token_${id}`)
      await secrets.set('accounts', JSON.stringify((await stored()).filter((a) => a.id !== id)))
      return { revoked }
    }
  }
}
