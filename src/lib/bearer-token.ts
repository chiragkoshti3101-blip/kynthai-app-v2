/**
 * Bearer tokens at rest (H4): share/invite tokens are stored only as a keyed
 * HMAC-SHA256 digest (same hashValue used for encrypted-field lookup hashes).
 * The plaintext token exists only in the link handed to the recipient, so a
 * database read alone no longer yields a usable token.
 *
 * Dual-read: rows written before this change still carry the plaintext token
 * in the legacy column. matchesBearerToken accepts either the digest of the
 * presented token or an exact legacy plaintext match, so live links keep
 * working until they expire or are re-issued. New writes must store the
 * digest in the *_hash column and NULL in the legacy column.
 */
import { timingSafeEqual } from 'crypto'
import { hashValue } from './encryption'

export function hashBearerToken(token: string): string {
  return hashValue(token)
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

export function matchesBearerToken(
  presented: string | null | undefined,
  storedHash: string | null | undefined,
  legacyPlaintext?: string | null,
): boolean {
  if (!presented) return false
  if (storedHash && safeEqual(hashBearerToken(presented), storedHash)) return true
  if (legacyPlaintext && safeEqual(presented, legacyPlaintext)) return true
  return false
}

/**
 * Prisma/REST where clause matching a token by digest OR legacy plaintext.
 * Use with findFirst (the OR defeats unique lookup by design during the
 * dual-read window).
 */
export function bearerTokenWhere(
  hashField: string,
  legacyField: string,
  token: string,
): Record<string, unknown> {
  return {
    OR: [{ [hashField]: hashBearerToken(token) }, { [legacyField]: token }],
  }
}
