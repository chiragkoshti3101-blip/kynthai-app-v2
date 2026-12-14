import { NextRequest } from 'next/server'
import { beforeEach, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({ auth: vi.fn(), send: vi.fn(), list: vi.fn() }))
vi.mock('@/lib/api-helpers', () => ({
  requireSystemToken: m.auth,
  jsonOk: (body: unknown) => Response.json(body),
  jsonError: (error: string, status: number) => Response.json({ error }, { status }),
}))
vi.mock('@/lib/db', () => ({ db: { pushSubscription: { findMany: m.list } } }))
vi.mock('@/lib/notifications', () => ({ sendNotification: m.send }))
import { POST } from '@/app/api/notifications/push/route'

const request = () => new NextRequest('https://example.invalid/api/notifications/push', {
  method: 'POST', body: JSON.stringify({ title: 'Fixture', body: 'Fixture', userId: 'test' }),
})
beforeEach(() => { vi.resetAllMocks(); m.auth.mockResolvedValue({ response: null }) })

it('checks the system token before attempting delivery', async () => {
  m.auth.mockResolvedValue({ response: new Response(null, { status: 401 }) })
  expect((await POST(request())).status).toBe(401)
  expect(m.send).not.toHaveBeenCalled()
  expect(m.list).not.toHaveBeenCalled()
})

it('reports only accepted pushes as sent, separately from inbox records', async () => {
  for (const ok of [true, false]) {
    m.send.mockResolvedValue({ delivered: ok, notificationLogId: 'inbox', results: [{ channel: 'push', result: { ok } }] })
    expect(await (await POST(request())).json()).toEqual({
      sent: ok ? 1 : 0, failed: ok ? 0 : 1, notAttempted: 0, inboxRecorded: 1, total: 1,
    })
  }
  m.send.mockResolvedValue({ delivered: false, notificationLogId: 'inbox', results: [] })
  expect(await (await POST(request())).json()).toEqual({ sent: 0, failed: 0, notAttempted: 1, inboxRecorded: 1, total: 1 })
  expect(m.list).not.toHaveBeenCalled()
})
