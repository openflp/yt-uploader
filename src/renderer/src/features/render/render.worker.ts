import {
  ALL_FORMATS, AudioSampleSink, AudioSampleSource, BlobSource, CanvasSource, Input, Mp4OutputFormat, Output,
  StreamTarget, canEncodeAudio, getFirstEncodableVideoCodec, type StreamTargetChunk
} from 'mediabunny'
import { coverCrop, estimateRenderBytes } from '@shared/render'

export type ToWorker = { type: 'start'; audio: File; cover: File } | { type: 'ack' }
export type FromWorker =
  | { type: 'begin'; estimate: number }
  | { type: 'write'; data: Uint8Array; position: number }
  | { type: 'progress'; value: number }
  | { type: 'done' }
  | { type: 'error'; code: string }

const send = (message: FromWorker) => self.postMessage(message)
let acknowledge = () => {}
// каждый кусок ждёт, пока main его запишет: память не копит весь ролик
const ask = (message: FromWorker) => new Promise<void>((resolve) => { acknowledge = resolve; send(message) })

// кодер AAC в разных системах принимает разный битрейт: проверяем ровно ту пару, которой будем кодировать
async function pickSound(numberOfChannels: number, sampleRate: number) {
  for (const codec of ['aac', 'opus'] as const) {
    for (const bitrate of [384_000, 320_000, 256_000, 192_000, 128_000]) {
      if (await canEncodeAudio(codec, { numberOfChannels, sampleRate, bitrate })) return { codec, bitrate }
    }
  }
  return null
}

async function render(audio: File, cover: File): Promise<void> {
  const input = new Input({ source: new BlobSource(audio), formats: ALL_FORMATS })
  const track = await input.getPrimaryAudioTrack()
  if (!track || !(await track.canDecode())) throw new Error('render/no-codec')
  const duration = await input.computeDuration()
  const size = { width: 1920, height: 1080 }
  const videoCodec = await getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { ...size, bitrate: 1_000_000 })
  const sound = await pickSound(await track.getNumberOfChannels(), await track.getSampleRate())
  if (!videoCodec || !sound) throw new Error('render/no-codec')

  const image = await createImageBitmap(cover)
  const canvas = new OffscreenCanvas(size.width, size.height)
  const { sx, sy, sw, sh } = coverCrop(image.width, image.height)
  canvas.getContext('2d')!.drawImage(image, sx, sy, sw, sh, 0, 0, size.width, size.height)

  await ask({ type: 'begin', estimate: estimateRenderBytes(duration) })
  const writable = new WritableStream<StreamTargetChunk>({ write: ({ data, position }) => ask({ type: 'write', data, position }) })
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: new StreamTarget(writable, { chunked: true, chunkSize: 4 * 1024 * 1024 }) })
  const video = new CanvasSource(canvas, { codec: videoCodec, bitrate: 1_000_000, keyFrameInterval: 10 })
  const audioSource = new AudioSampleSource(sound)
  output.addVideoTrack(video, { frameRate: 1 })
  output.addAudioTrack(audioSource)
  await output.start()

  // картинка одна: кадр в секунду, вперемешку со звуком
  let second = 0
  const frames = async (until: number) => {
    for (; second < Math.min(until, duration); second++) {
      await video.add(second, Math.min(1, duration - second))
      send({ type: 'progress', value: second / duration })
    }
  }
  for await (const sample of new AudioSampleSink(track).samples()) {
    await frames(sample.timestamp + sample.duration)
    await audioSource.add(sample)
    sample.close()
  }
  await frames(duration)
  await output.finalize()
}

self.onmessage = ({ data }: MessageEvent<ToWorker>) => {
  if (data.type === 'ack') return acknowledge()
  render(data.audio, data.cover).then(
    () => send({ type: 'done' }),
    (error: unknown) => send({ type: 'error', code: /render\/[a-z-]+/.exec(String(error))?.[0] ?? `render/failed ${String(error)}` })
  )
}
