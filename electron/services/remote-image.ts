// Картинки Google (фото канала, превью видео) скачивает main и отдаёт как data: URL, чтобы не открывать renderer доступ в сеть.
export async function fetchImage(url: string | undefined, request: typeof fetch): Promise<string | undefined> {
  try {
    if (!url) return
    const { protocol, hostname } = new URL(url)
    if (protocol !== 'https:' || !/(^|\.)(ggpht|googleusercontent|ytimg)\.com$/.test(hostname)) return
    const response = await request(url, { signal: AbortSignal.timeout(8000) })
    const type = response.headers.get('content-type') ?? ''
    if (!response.ok || !/^image\/(jpe?g|png|webp|gif)\b/.test(type)) return
    const data = Buffer.from(await response.arrayBuffer())
    if (data.length > 500_000) return
    return `data:${type.split(';')[0]};base64,${data.toString('base64')}`
  } catch {
    return // картинка не обязательна
  }
}
