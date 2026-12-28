import { closeSync, fsyncSync, mkdirSync, openSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const BUSY = new Set(['EPERM', 'EACCES', 'EBUSY'])
const ATTEMPTS = 5

// Windows: антивирус или индексатор могут на миг держать файл, и rename падает.
function replace(from: string, to: string): void {
  for (let attempt = 1; ; attempt += 1) {
    try {
      renameSync(from, to)
      return
    } catch (error) {
      if (attempt >= ATTEMPTS || !BUSY.has((error as NodeJS.ErrnoException).code ?? '')) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20 * attempt)
    }
  }
}

/** Либо старое содержимое, либо новое целиком: временный файл рядом, fsync, rename. Права только владельцу. */
export function writeFileAtomic(file: string, data: string | Uint8Array): void {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const temp = `${file}.${process.pid}.tmp`
  try {
    rmSync(temp, { force: true })
    const handle = openSync(temp, 'wx', 0o600)
    try {
      writeFileSync(handle, data)
      fsyncSync(handle)
    } finally {
      closeSync(handle)
    }
    replace(temp, file)
  } finally {
    rmSync(temp, { force: true })
  }
}
