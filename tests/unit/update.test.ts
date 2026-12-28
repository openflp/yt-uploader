import { describe, expect, it } from 'vitest'
import { parseAtomFeed, releasePageUrl, RELEASES_API, isReleaseApiUrl } from '../../shared/update'

const repo = 'https://github.com/openflp/yt-uploader'
const feed = (href: string) => `<feed xmlns="http://www.w3.org/2005/Atom"><entry><link href="${href}"/></entry></feed>`

describe('адреса репозитория', () => {
  it('принимает только свой репозиторий', () => {
    expect(releasePageUrl('v1.0.0')).toBe(`${repo}/releases/tag/v1.0.0`)
    expect(isReleaseApiUrl(RELEASES_API)).toBe(true)
    expect(isReleaseApiUrl('https://api.github.com/repos/other/yt-uploader/releases')).toBe(false)
    expect(parseAtomFeed(feed(`${repo}/releases/tag/v1.2.0`))).toMatchObject([{ version: '1.2.0' }])
    expect(parseAtomFeed(feed('https://github.com/other/app/releases/tag/v1.2.0'))).toEqual([])
  })
})
