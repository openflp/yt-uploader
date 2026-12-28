import { inspect } from 'node:util'

const HIDDEN = '[скрыто]'
const KEYS = 'access_token|refresh_token|id_token|client_secret|code_verifier|code|upload_id|authorization|key'

const RULES: readonly (readonly [RegExp, string])[] = [
  // пары «ключ: значение» в JSON, выводе inspect и строках запроса
  [new RegExp(`((?<![\\w-])(?:${KEYS})["']?\\s*[=:]\\s*)("[^"]*"|'[^']*'|(?:Bearer |Basic )?[^\\s&,;"'}\\]]+)`, 'gi'), `$1${HIDDEN}`],
  [/\b(Bearer|Basic)\s+[\w.~+/=-]{8,}/gi, `$1 ${HIDDEN}`],
  // узнаваемые форматы Google: access, refresh, client secret, код авторизации, API key
  [/\bya29\.[\w.-]+|\b1\/\/[\w-]{10,}|\bGOCSPX-[\w-]+|\b4\/0[\w-]{10,}|\bAIza[\w-]{20,}/g, HIDDEN],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, HIDDEN]
]

export function redact(text: string): string {
  return RULES.reduce((out, [pattern, to]) => out.replace(pattern, to), text)
}

function format(args: unknown[]): string {
  return redact(args.map((item) => (typeof item === 'string' ? item : inspect(item, { depth: 4 }))).join(' '))
}

/** Единственный путь в лог из main-процесса. */
export const log = {
  error: (...args: unknown[]): void => console.error(format(args)),
  warn: (...args: unknown[]): void => console.warn(format(args))
}
