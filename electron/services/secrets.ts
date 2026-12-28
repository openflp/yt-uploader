import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { writeFileAtomic } from './atomic-file'

export interface SecretCrypto {
  available(): Promise<boolean>
  /** true: ключ не защищён (Linux без keyring, backend basic_text). */
  weak(): boolean
  encrypt(value: string): Promise<Buffer>
  decrypt(data: Buffer): Promise<{ value: string; stale: boolean }>
}

/** Electron safeStorage в виде SecretCrypto. Вызывать только после app ready. */
export function safeStorageCrypto(storage: Electron.SafeStorage, platform: NodeJS.Platform = process.platform): SecretCrypto {
  return {
    available: () => storage.isAsyncEncryptionAvailable(),
    weak: () => platform === 'linux' && ['basic_text', 'unknown'].includes(storage.getSelectedStorageBackend()),
    encrypt: (value) => storage.encryptStringAsync(value),
    decrypt: async (data) => {
      const { result, shouldReEncrypt } = await storage.decryptStringAsync(data)
      return { value: result, stale: shouldReEncrypt }
    }
  }
}

const ID = /^[A-Za-z0-9_-]{1,64}$/

/** Секреты по файлу на аккаунт. Открытым текстом на диск не пишется ничего и никогда. */
export function createSecretStore(dir: string, crypto: SecretCrypto) {
  const memory = new Map<string, string>()
  let weakAllowed = false

  const fileOf = (id: string): string => {
    if (!ID.test(id)) throw new Error('Некорректный идентификатор аккаунта')
    return join(dir, `${id}.bin`)
  }
  const persistent = async (): Promise<boolean> => (await crypto.available()) && (weakAllowed || !crypto.weak())

  return {
    persistent,
    /** Согласие пользователя хранить на диске без keyring. */
    allowWeak(): void {
      weakAllowed = true
    },
    async set(id: string, value: string): Promise<'disk' | 'memory'> {
      const file = fileOf(id)
      if (!(await persistent())) {
        rmSync(file, { force: true }) // иначе после перезапуска вернулось бы старое значение
        memory.set(id, value)
        return 'memory'
      }
      writeFileAtomic(file, await crypto.encrypt(value))
      memory.delete(id)
      return 'disk'
    },
    async get(id: string): Promise<string | null> {
      const file = fileOf(id)
      const held = memory.get(id)
      if (held !== undefined) return held
      let data: Buffer
      try {
        data = readFileSync(file)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
        throw error
      }
      const { value, stale } = await crypto.decrypt(data)
      if (stale && (await persistent())) writeFileAtomic(file, await crypto.encrypt(value))
      return value
    },
    delete(id: string): void {
      memory.delete(id)
      rmSync(fileOf(id), { force: true })
    }
  }
}
