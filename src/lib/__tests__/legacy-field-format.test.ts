import { createCipheriv, randomBytes } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

it('reads earlier authenticated field encodings and keeps new writes on the current key', async () => {
  const key = randomBytes(32).toString('hex')
  vi.stubEnv('ENCRYPTION_KEY', key)
  vi.resetModules()
  const { decryptValue, encryptValue, decryptString, tryDecryptValue } = await import('../encryption')
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(key.slice(0, 32), 'utf8'), iv)
  const body = Buffer.concat([cipher.update('Fixture provider', 'utf8'), cipher.final()])
  const legacy = Buffer.concat([iv, cipher.getAuthTag(), body])
  expect(decryptValue(legacy.toString('base64'))).toBe('Fixture provider')
  expect(decryptString(encryptValue('New fixture'))).toBe('New fixture')
  legacy[12] ^= 1
  expect(tryDecryptValue(legacy.toString('base64'))).toBeNull()
})
