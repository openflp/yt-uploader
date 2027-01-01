// Временные файлы рендера: пишутся потоком по позициям, ролик не держится в памяти.
import { randomUUID } from 'node:crypto'
import { mkdir, open, readdir, rm, statfs, type FileHandle } from 'node:fs/promises'
import { join } from 'node:path'

const NAME = /^render-[0-9a-f-]{36}\.mp4$/

const freeSpace = async (dir: string): Promise<number> => {
  const stats = await statfs(dir)
  return stats.bavail * stats.bsize
}

export function createRenderTemp(dir: string, free: (dir: string) => Promise<number> = freeSpace) {
  const active = new Map<string, { handle: FileHandle; path: string; limit: number }>()

  const get = (id: string) => {
    const job = active.get(id)
    if (!job) throw new Error('render/unknown-job')
    return job
  }

  return {
    async start(estimate: number): Promise<string> {
      await mkdir(dir, { recursive: true })
      if ((await free(dir)) < estimate) throw new Error('render/no-space')
      const id = randomUUID()
      const path = join(dir, `render-${id}.mp4`)
      active.set(id, { handle: await open(path, 'wx', 0o600), path, limit: estimate * 2 })
      return id
    },
    async write(id: string, position: number, chunk: Uint8Array): Promise<void> {
      const job = get(id)
      // renderer не должен иметь возможность раздуть файл без предела
      if (!Number.isSafeInteger(position) || position < 0 || position + chunk.byteLength > job.limit) throw new Error('render/bad-write')
      let done = 0
      while (done < chunk.byteLength) done += (await job.handle.write(chunk, done, chunk.byteLength - done, position + done)).bytesWritten
    },
    async finish(id: string): Promise<string> {
      const job = get(id)
      active.delete(id)
      await job.handle.close()
      return job.path
    },
    async discard(id: string): Promise<void> {
      const job = active.get(id)
      if (!job) return
      active.delete(id)
      await job.handle.close()
      await rm(job.path, { force: true })
    },
    /** Удаляет остатки прошлых запусков; keep: файлы, которые ещё ждут в очереди. */
    async cleanup(keep: ReadonlySet<string> = new Set()): Promise<void> {
      const busy = new Set([...active.values()].map((job) => job.path))
      for (const name of await readdir(dir).catch(() => [])) {
        const path = join(dir, name)
        if (NAME.test(name) && !keep.has(path) && !busy.has(path)) await rm(path, { force: true })
      }
    }
  }
}
