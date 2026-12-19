import { createCipheriv, createHmac, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

// Regression guard: scripts/encrypt-existing-data.mjs once wrote
// base64(iv):base64(tag):base64(ct) with a UTF-8-slice key, which the app
// cannot read. The backfill must write the app format with the app key.
it('backfill script writes app-format ciphertext the app can read', async () => {
  const script = readFileSync(join(process.cwd(), 'scripts/encrypt-existing-data.mjs'), 'utf8')
  expect(script).toContain('Buffer.concat([iv, authTag, encrypted]).toString')
  expect(script).not.toContain("`${iv.toString('base64')}:${authTag.toString('base64')}")
  expect(script).toContain("Buffer.from(trimmed, 'hex')")

  const key = randomBytes(32).toString('hex')
  vi.stubEnv('ENCRYPTION_KEY', key)
  vi.resetModules()
  const { decryptValue, hashValue } = await import('../encryption')
  // Exactly what the patched script writes for a 64-char hex key.
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(key, 'hex'), iv)
  const body = Buffer.concat([cipher.update('Fixture Name', 'utf8'), cipher.final()])
  const written = Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
  expect(decryptValue(written)).toBe('Fixture Name')
  const scriptHash = createHmac('sha256', Buffer.from(key, 'hex'))
    .update('Fixture Name').digest('hex')
  expect(hashValue('Fixture Name')).toBe(scriptHash)
})
