import { beforeAll, describe, expect, it } from 'vitest'
import { bearerTokenWhere, hashBearerToken, matchesBearerToken } from '../bearer-token'

describe('bearer tokens at rest (H4)', () => {
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'a'.repeat(64)
  })

  it('stores a digest, not the token', () => {
    const digest = hashBearerToken('live-token-value')
    expect(digest).not.toContain('live-token-value')
    expect(digest).toMatch(/^[0-9a-f]{64}$/)
  })

  it('matches by digest and by legacy plaintext (dual-read)', () => {
    const digest = hashBearerToken('tok-123')
    expect(matchesBearerToken('tok-123', digest, null)).toBe(true)
    expect(matchesBearerToken('tok-123', null, 'tok-123')).toBe(true)
    expect(matchesBearerToken('wrong', digest, 'tok-123')).toBe(false)
    expect(matchesBearerToken('', digest, 'tok-123')).toBe(false)
    expect(matchesBearerToken(null, digest, 'tok-123')).toBe(false)
    // The stored digest itself is not a usable token.
    expect(matchesBearerToken(digest, digest, null)).toBe(false)
  })

  it('builds a dual-read where clause', () => {
    expect(bearerTokenWhere('shareToken_hash', 'shareToken', 'tok-123')).toEqual({
      OR: [
        { shareToken_hash: hashBearerToken('tok-123') },
        { shareToken: 'tok-123' },
      ],
    })
  })
})
