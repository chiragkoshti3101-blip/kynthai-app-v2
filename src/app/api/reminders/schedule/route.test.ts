import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { POST } from './route'

const mocks = vi.hoisted(() => ({
  requireSystemToken: vi.fn(), count: vi.fn(), schedule: vi.fn(), audit: vi.fn(),
}))
vi.mock('@/lib/api-helpers', () => ({
  requireSystemToken: mocks.requireSystemToken,
  jsonOk: (body: unknown) => Response.json(body),
  jsonError: (error: string, status: number) => Response.json({ error }, { status }),
}))
vi.mock('@/lib/db', () => ({ db: {
  medication: { count: mocks.count },
  auditLog: { create: mocks.audit },
} }))
vi.mock('@/lib/security', () => ({ rateLimit: () => null }))
vi.mock('@/lib/ensure-reminders', () => ({ ensureTodayRemindersForAllActive: mocks.schedule }))
vi.mock('@/lib/logger', () => ({ logger: { phiSafeError: vi.fn() } }))

const run = () => POST(new NextRequest('http://localhost/api/reminders/schedule', { method: 'POST' }))

describe('scheduling audit', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.count.mockResolvedValue(4)
    mocks.schedule.mockResolvedValue(2)
    mocks.requireSystemToken.mockResolvedValue({ user: { id: 'system' } })
  })

  it('records scheduler activity without a foreign key to a fictitious user', async () => {
    expect((await run()).status).toBe(200)
    const entry = mocks.audit.mock.calls[0][0].data
    expect(entry).toMatchObject({ userId: null, category: 'system', action: 'reminder.schedule' })
    expect(JSON.parse(entry.metadata)).toEqual({
      actor: 'scheduler', medicationsScanned: 4, remindersCreated: 2,
    })
  })

  it('retains the real ID for an authorized administrator', async () => {
    mocks.requireSystemToken.mockResolvedValue({ user: { id: 'admin-fixture' } })
    await run()
    expect(mocks.audit.mock.calls[0][0].data.userId).toBe('admin-fixture')
  })

  it('reports audit failure without leaking database details', async () => {
    mocks.audit.mockRejectedValue(new Error('internal fixture details'))
    const response = await run()
    expect(response.status).toBe(500)
    expect(await response.text()).not.toContain('fixture')
  })
})
