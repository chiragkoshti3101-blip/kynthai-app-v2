import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  demoSessionDenial,
  isDemoIdentityEmail,
  isDemoLoginBlocked,
  isProductionEnvironment,
} from '../demo-policy'
import { getDemoAccountPassword } from '../demo-password'
import { isDemoLoginEnabled } from '../demo-mode'
import { demoProfileVerification } from '../demo-profiles'

/**
 * C3 regression tests: public demo credentials must not work in production,
 * demo sessions are read-only outside production, and the demo password
 * comes only from the server env var (absent = fail closed).
 */

const demoUser = { email: 'priya@demo.kynthai.app', isDemo: true }
const realUser = { email: 'real.patient@example.com', isDemo: false }

describe('isProductionEnvironment (fail closed on either signal)', () => {
  it('is production when NODE_ENV is production', () => {
    expect(isProductionEnvironment({ NODE_ENV: 'production' })).toBe(true)
  })
  it('is production when VERCEL_ENV is production', () => {
    expect(isProductionEnvironment({ NODE_ENV: 'development', VERCEL_ENV: 'production' })).toBe(true)
  })
  it('is not production for dev/preview', () => {
    expect(isProductionEnvironment({ NODE_ENV: 'development', VERCEL_ENV: 'preview' })).toBe(false)
    expect(isProductionEnvironment({})).toBe(false)
  })
})

describe('isDemoLoginBlocked', () => {
  it('blocks every seeded demo identity in production (NODE_ENV)', () => {
    for (const email of [
      'patient@demo.kynthai.app',
      'priya@demo.kynthai.app',
      'pathlabs@demo.kynthai.app',
      'caretaker@demo.kynthai.app',
      'admin@demo.kynthai.app',
      'doctor@kynthai.app',
      'admin@kynthai.app',
    ]) {
      expect(isDemoLoginBlocked(email, { NODE_ENV: 'production' })).toBe(true)
    }
  })

  it('blocks demo identities in production via VERCEL_ENV alone', () => {
    expect(
      isDemoLoginBlocked('patient@demo.kynthai.app', { VERCEL_ENV: 'production' }),
    ).toBe(true)
  })

  it('blocks any address on the demo subdomain in production', () => {
    expect(isDemoIdentityEmail('someone@demo.kynthai.app')).toBe(true)
    expect(isDemoLoginBlocked('someone@demo.kynthai.app', { NODE_ENV: 'production' })).toBe(true)
  })

  it('does not block real users in production or demo users outside it', () => {
    expect(isDemoLoginBlocked('real.patient@example.com', { NODE_ENV: 'production' })).toBe(false)
    expect(isDemoLoginBlocked('patient@demo.kynthai.app', { NODE_ENV: 'development' })).toBe(false)
    expect(isDemoLoginBlocked(null, { NODE_ENV: 'production' })).toBe(false)
  })
})

describe('demoSessionDenial (server-side read-only enforcement)', () => {
  it('rejects demo sessions entirely in production, including GET', () => {
    expect(demoSessionDenial(demoUser, 'GET', '/api/medications', { NODE_ENV: 'production' })).toBe('production')
    expect(demoSessionDenial(demoUser, 'POST', '/api/medications', { VERCEL_ENV: 'production' })).toBe('production')
  })

  it('still allows logout in production so a stale demo cookie can be cleared', () => {
    expect(demoSessionDenial(demoUser, 'POST', '/api/auth/logout', { NODE_ENV: 'production' })).toBeNull()
  })

  it('blocks demo mutations outside production', () => {
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(demoSessionDenial(demoUser, method, '/api/medications', { NODE_ENV: 'development' })).toBe('read-only')
    }
  })

  it('allows demo reads and auth session endpoints outside production', () => {
    expect(demoSessionDenial(demoUser, 'GET', '/api/medications', { NODE_ENV: 'development' })).toBeNull()
    expect(demoSessionDenial(demoUser, 'HEAD', '/api/medications', { NODE_ENV: 'development' })).toBeNull()
    expect(demoSessionDenial(demoUser, 'POST', '/api/auth/logout', { NODE_ENV: 'development' })).toBeNull()
    expect(demoSessionDenial(demoUser, 'DELETE', '/api/auth/sessions', { NODE_ENV: 'development' })).toBeNull()
    expect(demoSessionDenial(demoUser, 'POST', '/api/auth/revoke-sessions', { NODE_ENV: 'development' })).toBeNull()
  })

  it('treats a demo-flagged account as demo even with a non-demo email', () => {
    expect(
      demoSessionDenial({ email: 'qa@example.test', isDemo: true }, 'POST', '/api/medications', { NODE_ENV: 'development' }),
    ).toBe('read-only')
  })

  it('never denies real users', () => {
    expect(demoSessionDenial(realUser, 'POST', '/api/medications', { NODE_ENV: 'production' })).toBeNull()
    expect(demoSessionDenial(null, 'POST', '/api/medications', { NODE_ENV: 'production' })).toBeNull()
  })
})

describe('getDemoAccountPassword (env-only, fail closed)', () => {
  it('returns null when the env var is absent or blank', () => {
    expect(getDemoAccountPassword({})).toBeNull()
    expect(getDemoAccountPassword({ DEMO_ACCOUNT_PASSWORD: '' })).toBeNull()
    expect(getDemoAccountPassword({ DEMO_ACCOUNT_PASSWORD: '   ' })).toBeNull()
  })

  it('returns the configured value when set', () => {
    expect(getDemoAccountPassword({ DEMO_ACCOUNT_PASSWORD: 'test-only-value' })).toBe('test-only-value')
  })
})

describe('demoProfileVerification', () => {
  it('is never verified in production', () => {
    expect(demoProfileVerification({ NODE_ENV: 'production' })).toEqual({
      verified: false,
      verificationStatus: 'pending',
    })
    expect(demoProfileVerification({ VERCEL_ENV: 'production' }).verified).toBe(false)
  })

  it('is verified outside production so the demo portal renders', () => {
    expect(demoProfileVerification({ NODE_ENV: 'development' }).verified).toBe(true)
  })
})

describe('isDemoLoginEnabled', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('is off in production even if explicitly enabled', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DEMO_LOGIN', 'true')
    expect(isDemoLoginEnabled()).toBe(false)
  })

  it('is on outside production unless explicitly disabled', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DEMO_LOGIN', '')
    expect(isDemoLoginEnabled()).toBe(true)
    vi.stubEnv('NEXT_PUBLIC_ENABLE_DEMO_LOGIN', 'false')
    expect(isDemoLoginEnabled()).toBe(false)
  })
})
