import { describe, expect, it } from 'vitest'
import { redact } from '../../electron/services/log'

describe('redact', () => {
  it.each([
    ['ya29.a0AfFAKE_access-token', 'ya29.a0AfFAKE_access-token'],
    ['{"client_secret":"GOCSPX-fake_value"}', 'fake_value'],
    ['http://127.0.0.1:5000/?code=4/0AfakeAuthCode123&state=x', 'AfakeAuthCode123'],
    ['https://www.googleapis.com/upload?upload_id=ABPtcFAKE123', 'ABPtcFAKE123'],
    ["{ access_token: 'opaque-value' }", 'opaque-value'],
    ['Authorization: Bearer abcdefgh12345678', 'abcdefgh12345678'],
    ['account user.name@example.com', 'user.name@example.com']
  ])('скрывает значение в %s', (input, secret) => {
    expect(redact(input)).not.toContain(secret)
  })

  it('не трогает обычные сообщения', () => {
    const text = 'Window failed: ERR_FILE_NOT_FOUND, exit code 1, statusCode: 404'
    expect(redact(text)).toBe(text)
  })
})
