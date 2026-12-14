import { beforeEach, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
const m = vi.hoisted(() => ({ count: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), gate: vi.fn() }))
vi.mock('@/lib/db', () => {
  const model = { count: m.count, findMany: m.findMany, findFirst: m.findFirst }
  return { db: { user: model, pushSubscription: model, reminder: model, medication: model, notificationLog: model, auditLog: model } }
})
vi.mock('@/lib/operator-token', () => ({ requireOperatorToken: m.gate }))
import { GET } from '@/app/api/admin/diag/notifications/route'
beforeEach(() => { vi.resetAllMocks(); m.gate.mockReturnValue(null); m.count.mockResolvedValue(0); m.findMany.mockResolvedValue([]); m.findFirst.mockResolvedValue(null) })
it('checks operator auth before reads', async () => {
  m.gate.mockReturnValue(Response.json({}, { status: 401 }))
  expect((await GET(new NextRequest('https://test/'))).status).toBe(401)
  expect(m.count).not.toHaveBeenCalled()
})
it('reports canonical reminder store and aggregates only', async () => {
  // Email is not configured in the test environment, so the adapter correctly
  // reports itself unhealthy with an actionable warning — a silent "ok" here
  // would hide that password resets and invites cannot be delivered.
  const response = await GET(new NextRequest('https://test/'))
  expect(response.status).toBe(503)
  expect(await response.json()).toMatchObject({
    ok: false,
    reminderTable: 'reminders',
    pushSubsDistinctUsers: 0,
    emailConfigured: false,
    emailWarning: expect.stringContaining('SENDGRID_API_KEY'),
  })
  expect(m.findMany.mock.calls.every(([args]) => !args.select.token && !args.select.body && !args.select.email)).toBe(true)
})

it('reports healthy when email is configured', async () => {
  vi.stubEnv('SENDGRID_API_KEY', 'test-key')
  vi.stubEnv('SENDGRID_FROM_EMAIL', 'test@kynthai.app')
  const response = await GET(new NextRequest('https://test/'))
  expect(response.status).toBe(200)
  expect(await response.json()).toMatchObject({ ok: true, emailConfigured: true })
  vi.unstubAllEnvs()
})
it('does not report healthy when adapter reads fail', async () => {
  m.count.mockRejectedValue(new Error('missing schema'))
  const response = await GET(new NextRequest('https://test/'))
  expect(response.status).toBe(503)
  expect(await response.json()).toMatchObject({ ok: false, usersTotal: null, unavailable: expect.arrayContaining(['usersTotal']) })
})

it('counts only accepted push attempts as deliveries and never exposes monitoring credentials', async () => {
  vi.stubEnv('SENTRY_DSN', 'opaque-monitoring-setting')
  try {
    m.count.mockImplementation(async ({ where } = {}) => {
      if (where?.channel !== 'push') return 0
      return where.status === 'sent' ? 5 : where.status === 'failed' ? 2 : where.status === 'processing' ? 1 : 8
    })
    const result = await (await GET(new NextRequest('https://test/'))).json()
    expect(result).toMatchObject({ pushDeliveries24h: 5, pushFailures24h: 2, pushProcessing24h: 1, sentryServerConfigured: true })
    expect(JSON.stringify(result)).not.toContain('opaque-monitoring-setting')
  } finally { vi.unstubAllEnvs() }
})
