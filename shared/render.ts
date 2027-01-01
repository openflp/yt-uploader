// Чистая логика «аудио + обложка → видео»: без DOM и Node, нужна обоим процессам.
export const AUDIO_EXTENSIONS = ['mp3', 'wav', 'flac', 'ogg', 'aac'] as const

export const isAudioName = (name: string): boolean =>
  AUDIO_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(`.${ext}`))

/** Вырезает из обложки центральную часть с пропорциями кадра: без полей и растягивания. */
export function coverCrop(width: number, height: number, frameWidth = 1920, frameHeight = 1080) {
  const scale = Math.max(frameWidth / width, frameHeight / height)
  const sw = frameWidth / scale
  const sh = frameHeight / scale
  return { sx: (width - sw) / 2, sy: (height - sh) / 2, sw, sh }
}

/** Оценка с запасом: статичная картинка до 1 Мбит/с и звук 384 кбит/с. */
export const estimateRenderBytes = (seconds: number): number =>
  Math.ceil((seconds * (1_000_000 + 384_000)) / 8) + 16 * 1024 * 1024

/** «Исполнитель - Трек.mp3» → {artist} и {title}; без разделителя всё считается названием. */
export function applyTemplate(template: string, fileName: string): string {
  const name = fileName.replace(/\.[^.]+$/, '')
  const parts = /^(.+?)\s+[-–—]\s+(.+)$/.exec(name)
  const values: Record<string, string> = { artist: parts?.[1] ?? '', title: parts?.[2] ?? name, file: name }
  return template.replace(/\{(artist|title|file)\}/g, (_, key: string) => values[key]!)
}
