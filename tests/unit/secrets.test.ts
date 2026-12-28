import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { log } from '../../electron/services/log'
import { createSecretStore, type SecretCrypto } from '../../electron/services/secrets'
import { dump, tempDir } from './helpers'

const SECRET = '1//0gFAKE-refresh-token_for-tests-only'

// Поддельный safeStorage с настоящим шифрованием: в тестах нет ключницы ОС.
function fakeCrypto(options: { available?: boolean; weak?: boolean } = {}): SecretCrypto {
  const key = randomBytes(32)
  return {
    available: async () => options.available ?? true,
    weak: () => options.weak ?? false,
    encrypt: async (value) => {
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, iv)
      const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
      return Buffer.concat([iv, cipher.getAuthTag(), body])
    },
    decrypt: async (data) => {
      const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
      decipher.setAuthTag(data.subarray(12, 28))
      return { value: Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8'), stale: false }
    }
  }
}

describe('хранилище секретов', () => {
  it('не оставляет секрет открытым ни в файлах, ни в логах', async () => {
    const output: string[] = []
    for (const method of ['error', 'warn', 'log'] as const) vi.spyOn(console, method).mockImplementation((...args) => void output.push(args.join(' ')))
    const dir = tempDir()
    const crypto = fakeCrypto()
    const store = createSecretStore(dir, crypto)

    expect(await store.set('account-1', SECRET)).toBe('disk')
    expect(await createSecretStore(dir, crypto).get('account-1')).toBe(SECRET)
    log.error('refresh failed', { refresh_token: SECRET })
    log.error(new Error(`Authorization: Bearer ${SECRET}`))

    expect(dump(dir)).not.toContain(SECRET)
    expect(dump(dir)).not.toContain(Buffer.from(SECRET).toString('base64'))
    expect(output).toHaveLength(2)
    expect(output.join('\n')).not.toContain(SECRET)
    if (process.platform !== 'win32') expect(statSync(join(dir, 'account-1.bin')).mode & 0o777).toBe(0o600)
  })

  it.each([
    ['Linux без keyring', { weak: true }],
    ['шифрование недоступно', { available: false }]
  ])('%s: держит только в памяти', async (_name, options) => {
    const dir = tempDir()
    const store = createSecretStore(dir, fakeCrypto(options))
    expect(await store.set('a', SECRET)).toBe('memory')
    expect(await store.get('a')).toBe(SECRET)
    expect(dump(dir)).toBe('')
  })

  it('без keyring пишет на диск только после согласия', async () => {
    const dir = tempDir()
    const store = createSecretStore(dir, fakeCrypto({ weak: true }))
    store.allowWeak()
    expect(await store.set('a', SECRET)).toBe('disk')
    expect(dump(dir)).not.toContain(SECRET)
  })

  it('удаляет и не пускает путь вместо идентификатора', async () => {
    const dir = tempDir()
    const store = createSecretStore(dir, fakeCrypto())
    await store.set('a', SECRET)
    store.delete('a')
    expect(existsSync(join(dir, 'a.bin'))).toBe(false)
    expect(await store.get('a')).toBeNull()
    await expect(store.set('../a', SECRET)).rejects.toThrow()
  })
})
