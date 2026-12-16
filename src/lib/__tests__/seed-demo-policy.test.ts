import { afterEach, describe, expect, it, vi } from 'vitest'
import { isSeedDemoDisabled, seedDemoResponseBody } from '@/lib/seed-demo-policy'

describe('seed-demo policy (KYN-HIGH-005, C3)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('disables seed in production unconditionally — no ALLOW_SEED_DEMO override', () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('ALLOW_SEED_DEMO', '')
    expect(isSeedDemoDisabled()).toBe(true)
    vi.stubEnv('ALLOW_SEED_DEMO', 'true')
    expect(isSeedDemoDisabled()).toBe(true)
  })

  it('disables seed when only VERCEL_ENV is production', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('ALLOW_SEED_DEMO', 'true')
    expect(isSeedDemoDisabled()).toBe(true)
  })

  it('allows seed outside production', () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('VERCEL_ENV', 'preview')
    expect(isSeedDemoDisabled()).toBe(false)
  })

  it('never returns password material in response body', () => {
    const body = seedDemoResponseBody(2, [{ email: 'a@test', action: 'updated' }])
    expect(body).not.toHaveProperty('password')
    expect(JSON.stringify(body)).not.toMatch(/password/i)
  })
})
