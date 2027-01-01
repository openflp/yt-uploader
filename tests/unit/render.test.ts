import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createRenderTemp } from '../../electron/services/render-temp'
import { applyTemplate, coverCrop, isAudioName } from '../../shared/render'

let dir: string
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'render-')) })
afterEach(async () => { await rm(dir, { recursive: true, force: true }) })

describe('render', () => {
  it('распознаёт аудио, кадрирует обложку и заполняет шаблон', () => {
    expect(isAudioName('A.FLAC')).toBe(true)
    expect(isAudioName('a.mp4')).toBe(false)
    expect(coverCrop(1000, 1000)).toEqual({ sx: 0, sy: 218.75, sw: 1000, sh: 562.5 })
    expect(applyTemplate('{artist}: {title}', 'Band - Song.mp3')).toBe('Band: Song')
  })

  it('пишет по позициям, ограничивает размер и чистит остатки', async () => {
    const temp = createRenderTemp(dir, async () => 1e9)
    const id = await temp.start(10)
    await temp.write(id, 2, new Uint8Array([3, 4]))
    await temp.write(id, 0, new Uint8Array([1, 2]))
    await expect(temp.write(id, 19, new Uint8Array(2))).rejects.toThrow('render/bad-write')
    const path = await temp.finish(id)
    expect([...(await readFile(path))]).toEqual([1, 2, 3, 4])
    await temp.cleanup(new Set([path]))
    expect(await readdir(dir)).toHaveLength(1)
    await temp.cleanup()
    expect(await readdir(dir)).toHaveLength(0)
  })

  it('отказывает без свободного места', async () => {
    await expect(createRenderTemp(dir, async () => 1).start(10)).rejects.toThrow('render/no-space')
  })
})
