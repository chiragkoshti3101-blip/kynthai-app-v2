import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { browserErrorConsent, COOKIE_CONSENT_KEY, COOKIE_CONSENT_LIFETIME, errorOptions } from '../error-privacy'

const sdk = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn(), captureMessage: vi.fn() }))
vi.mock('@sentry/nextjs', () => sdk)
let choice: unknown
beforeEach(() => {
  vi.resetModules()
  vi.resetAllMocks()
  choice = null
  vi.stubGlobal('window', { localStorage: {
    getItem(key: string) {
      if (key !== COOKIE_CONSENT_KEY) return null
      if (choice === 'unavailable') throw new Error('storage unavailable')
      return JSON.stringify(choice)
    },
  } })
})
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

const synthetic = {
  event_id: '0123456789abcdef0123456789abcdef', timestamp: 100,
  exception: { values: [{ type: 'TypeError', value: 'private-fixture', stacktrace: { frames: ['private-fixture'] } }] },
  message: 'private-fixture', transaction: 'private-fixture', breadcrumbs: [{ message: 'private-fixture' }],
  user: { email: 'private-fixture' }, request: { headers: { authorization: 'private-fixture' }, url: 'private-fixture', data: 'private-fixture' },
  extra: { notes: 'private-fixture' }, contexts: { device: 'private-fixture' }, tags: { private: 'private-fixture' },
}
it.each(['server', 'edge', 'browser'] as const)('keeps %s events free of raw values', site => {
  choice = { accepted: true, errorTracking: true, timestamp: Date.now() }
  const options = errorOptions(site)
  const safe = options.beforeSend(synthetic)
  expect(safe?.tags).toEqual({ runtime: site, category: 'TypeError' })
  expect(JSON.stringify(safe)).not.toContain('private-fixture')
  expect(options.beforeSend({ exception: { values: [{ type: 'private-fixture' }] } })?.tags.category).toBe('Error')
  expect(options.beforeSendTransaction()).toBeNull()
  expect(options.beforeBreadcrumb()).toBeNull()
  expect(options.sendDefaultPii).toBe(false)
})
it('requires a fresh grant that explicitly includes error reporting and checks withdrawal before sending', () => {
  const timestamp = Date.now()
  const valid = { accepted: true, errorTracking: true, timestamp }
  const options = errorOptions('browser')
  choice = valid
  expect(options.beforeSend(synthetic)).not.toBeNull()
  for (const rejected of [null, 'unavailable', { accepted: true, timestamp }, { ...valid, accepted: false },
    { ...valid, errorTracking: false }, { ...valid, timestamp: timestamp + 60000 },
    { ...valid, timestamp: timestamp - COOKIE_CONSENT_LIFETIME }, { ...valid, timestamp: 'invalid' }]) {
    choice = rejected
    expect(browserErrorConsent()).toBe(false)
    expect(options.beforeSend(synthetic)).toBeNull()
  }
})
it('never initializes a browser reporter without configuration and consent and disables replays', async () => {
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '')
  const api = await import('../sentry')
  choice = { accepted: true, errorTracking: true, timestamp: Date.now() }
  api.initSentry()
  expect(sdk.init).not.toHaveBeenCalled()
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', 'local-test-only')
  choice = null
  api.initSentry()
  expect(sdk.init).not.toHaveBeenCalled()
  choice = { accepted: true, errorTracking: true, timestamp: Date.now() }
  api.initSentry()
  api.initSentry()
  expect(sdk.init).toHaveBeenCalledOnce()
  expect(sdk.init.mock.calls[0][0]).toMatchObject({ replaysSessionSampleRate: 0, replaysOnErrorSampleRate: 0, tracesSampleRate: 0 })
  api.captureMessage('private-fixture')
  expect(sdk.captureMessage.mock.calls[0][0]).toBe('Application error')
  choice = null
  api.captureError('private-fixture')
  expect(sdk.captureException).not.toHaveBeenCalled()
})
