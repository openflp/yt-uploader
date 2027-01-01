import type { FromWorker, ToWorker } from './render.worker'

/** Рендерит «аудио + обложка» во временный файл в main и возвращает id этого файла. */
export function renderVideo(audio: File, cover: File, signal: AbortSignal, onProgress: (value: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
    let id = ''
    const post = (message: ToWorker) => worker.postMessage(message)
    const fail = (error: unknown) => {
      worker.terminate()
      if (id) void window.appApi.renderDiscard(id)
      reject(error)
    }
    signal.addEventListener('abort', () => fail(new Error('render/cancelled')), { once: true })
    worker.onerror = (event) => fail(new Error(`render/failed ${event.message}`))
    worker.onmessage = async ({ data }: MessageEvent<FromWorker>) => {
      try {
        if (data.type === 'begin') {
          id = await window.appApi.renderStart(data.estimate)
          if (signal.aborted) return void window.appApi.renderDiscard(id)
          post({ type: 'ack' })
        } else if (data.type === 'write') {
          await window.appApi.renderWrite(id, data.position, data.data)
          post({ type: 'ack' })
        } else if (data.type === 'progress') onProgress(data.value)
        else if (data.type === 'error') fail(new Error(data.code))
        else {
          worker.terminate()
          resolve(id)
        }
      } catch (error) {
        fail(error)
      }
    }
    if (signal.aborted) return fail(new Error('render/cancelled'))
    post({ type: 'start', audio, cover })
  })
}
