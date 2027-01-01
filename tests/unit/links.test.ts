import { describe, expect, it } from 'vitest'
import { linkAt, safeUrl } from '../../shared/links'

describe('links', () => {
  it('открывает только http(s) без учётных данных', () => {
    expect(safeUrl('https://youtu.be/x')).toBe('https://youtu.be/x')
    for (const bad of ['file:///etc/passwd', 'javascript:alert(1)', 'https://a:b@example.com']) expect(safeUrl(bad)).toBe(null)
  })

  it('находит ссылку под позицией без знаков препинания', () => {
    expect(linkAt('см. https://example.com/a. Дальше', 10)).toBe('https://example.com/a')
    expect(linkAt('см. https://example.com', 1)).toBe(null)
  })
})
