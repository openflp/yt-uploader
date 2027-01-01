// Политика ссылок: наружу открываются только http(s) без логина и пароля в адресе.
export function safeUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

/** Ссылка в тексте, на которую пришлась позиция index. Знаки препинания в конце в неё не входят. */
export function linkAt(text: string, index: number): string | null {
  for (const match of text.matchAll(/https?:\/\/[^\s<>"'«»]+/gi)) {
    const link = match[0].replace(/[.,;:!?)\]}]+$/, '')
    if (index >= match.index && index <= match.index + link.length) return safeUrl(link)
  }
  return null
}
