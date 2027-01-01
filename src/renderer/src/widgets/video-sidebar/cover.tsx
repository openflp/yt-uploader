import { useEffect, useState, type ReactNode } from 'react'
import { Skeleton } from '@/shared/ui/skeleton'

const WIDTH = 96
const HEIGHT = 54

/** Уменьшенный кадр 16:9 с обрезкой по центру. */
function shrink(source: CanvasImageSource, width: number, height: number): string | undefined {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const scale = Math.max(WIDTH / width, HEIGHT / height)
  canvas.getContext('2d')?.drawImage(source, (WIDTH - width * scale) / 2, (HEIGHT - height * scale) / 2, width * scale, height * scale)
  return width && height ? canvas.toDataURL('image/jpeg', 0.8) : undefined
}

/** Кадр из начала ролика; контейнеры, которые Chromium не читает, остаются со значком. */
function videoFrame(file: File): Promise<string | undefined> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    const done = (result?: string) => {
      clearTimeout(timer)
      URL.revokeObjectURL(url)
      video.removeAttribute('src')
      video.load()
      resolve(result)
    }
    const timer = setTimeout(done, 5000)
    video.muted = true
    video.preload = 'auto'
    video.onloadedmetadata = () => { video.currentTime = Math.min(1, video.duration / 2 || 0) }
    video.onseeked = () => done(shrink(video, video.videoWidth, video.videoHeight))
    video.onerror = () => done()
    video.src = url
  })
}

async function make(file: File): Promise<string | undefined> {
  if (file.type.startsWith('audio/')) return
  if (!file.type.startsWith('image/')) return videoFrame(file)
  const image = await createImageBitmap(file)
  try {
    return shrink(image, image.width, image.height)
  } finally {
    image.close()
  }
}

const made = new WeakMap<File, Promise<string | undefined>>()
let chain: Promise<unknown> = Promise.resolve()

// по одному: пачка из 50 роликов не должна открывать 50 декодеров сразу
function preview(file: File): Promise<string | undefined> {
  let result = made.get(file)
  if (!result) {
    result = chain.then(() => make(file)).catch(() => undefined)
    chain = result
    made.set(file, result)
  }
  return result
}

/** Превью локального файла: картинка или кадр видео. loading: кадр ещё готовится. */
export function usePreview(file: File | null | undefined): { src?: string; loading: boolean } {
  const [state, setState] = useState<{ file: File; url?: string }>()
  useEffect(() => {
    if (!file) return
    let live = true
    void preview(file).then((url) => { if (live) setState({ file, url }) })
    return () => { live = false }
  }, [file])
  const ready = state?.file === file
  return { src: ready ? state?.url : undefined, loading: Boolean(file) && !ready }
}

/** Обложка строки; пока картинки нет, значок того же размера. */
export function Cover({ src, loading, children }: { src?: string; loading?: boolean; children: ReactNode }) {
  return <span className="cover" aria-hidden="true">{loading ? <Skeleton className="size-full" /> : src ? <img src={src} alt="" /> : children}</span>
}
