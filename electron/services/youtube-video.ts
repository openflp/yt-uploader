// Чтение, изменение и удаление своего видео.
import type { VideoDetails, VideoPatch } from '@shared/types'

const API = 'https://www.googleapis.com/youtube/v3/videos'

interface Resource {
  snippet: { title: string; description?: string; tags?: string[]; categoryId: string; defaultLanguage?: string; defaultAudioLanguage?: string }
  status: { privacyStatus: VideoDetails['privacy']; publishAt?: string; license?: VideoDetails['license']; embeddable?: boolean; publicStatsViewable?: boolean; madeForKids?: boolean; selfDeclaredMadeForKids?: boolean; containsSyntheticMedia?: boolean }
}

export async function call(url: string, token: string, request: typeof fetch, init: RequestInit = {}): Promise<Response> {
  const response = await request(url, { ...init, headers: { authorization: `Bearer ${token}`, ...(init.body ? { 'content-type': 'application/json' } : {}) } })
  if (!response.ok) {
    const data = (await response.json().catch(() => ({}))) as { error?: { errors?: { reason?: string }[] } }
    throw new Error(`video/failed ${data.error?.errors?.[0]?.reason ?? response.status}`)
  }
  return response
}

async function read(token: string, id: string, request: typeof fetch): Promise<Resource> {
  const response = await call(`${API}?part=snippet,status&id=${encodeURIComponent(id)}`, token, request)
  const item = ((await response.json()) as { items?: Resource[] }).items?.[0]
  if (!item) throw new Error('video/not-found')
  return item
}

export async function getVideo(token: string, id: string, request: typeof fetch = fetch): Promise<VideoDetails> {
  return details(id, await read(token, id, request))
}

function details(id: string, { snippet, status }: Resource): VideoDetails {
  return {
    id,
    title: snippet.title,
    description: snippet.description ?? '',
    tags: snippet.tags ?? [],
    privacy: status.privacyStatus,
    forKids: status.selfDeclaredMadeForKids ?? status.madeForKids ?? false,
    embeddable: status.embeddable ?? false,
    publicStatsViewable: status.publicStatsViewable ?? false,
    license: status.license ?? 'youtube',
    publishAt: status.publishAt ?? ''
  }
}

/** videos.update стирает пропущенные поля, поэтому сначала читаем ролик и отправляем всё вместе. */
export async function saveVideo(token: string, video: VideoDetails, request: typeof fetch = fetch): Promise<void> {
  await write(token, video, await read(token, video.id, request), request)
}

/** Меняет доступ и теги, читая ролик один раз. null: менять нечего, квота на запись не тратится. */
export async function patchVideo(token: string, patch: VideoPatch, beforeWrite: () => void, request: typeof fetch = fetch): Promise<string | null> {
  const resource = await read(token, patch.id, request)
  const video = details(patch.id, resource)
  const key = (tag: string) => tag.toLowerCase()
  const removed = new Set(patch.removeTags.map(key))
  const tags = video.tags.filter((tag) => !removed.has(key(tag)))
  for (const tag of patch.addTags) if (!tags.some((other) => key(other) === key(tag))) tags.push(tag)
  const privacy = patch.privacy ?? video.privacy
  if (privacy === video.privacy && JSON.stringify(tags) === JSON.stringify(video.tags)) return null
  if (tags.join(',').length > 500) throw new Error('video/failed invalidTags')
  beforeWrite()
  await write(token, { ...video, privacy, tags }, resource, request)
  return video.title
}

async function write(token: string, video: VideoDetails, { snippet, status }: Resource, request: typeof fetch): Promise<void> {
  const scheduled = video.privacy === 'private' && status.publishAt && Date.parse(status.publishAt) > Date.now()
  await call(`${API}?part=snippet,status`, token, request, {
    method: 'PUT',
    body: JSON.stringify({
      id: video.id,
      snippet: {
        title: video.title,
        description: video.description,
        tags: video.tags,
        categoryId: snippet.categoryId,
        defaultLanguage: snippet.defaultLanguage,
        defaultAudioLanguage: snippet.defaultAudioLanguage
      },
      status: {
        privacyStatus: video.privacy,
        selfDeclaredMadeForKids: video.forKids,
        embeddable: video.embeddable,
        publicStatsViewable: video.publicStatsViewable,
        license: video.license,
        containsSyntheticMedia: status.containsSyntheticMedia,
        publishAt: scheduled ? status.publishAt : undefined
      }
    })
  })
}

export async function deleteVideo(token: string, id: string, request: typeof fetch = fetch): Promise<void> {
  await call(`${API}?id=${encodeURIComponent(id)}`, token, request, { method: 'DELETE' })
}
