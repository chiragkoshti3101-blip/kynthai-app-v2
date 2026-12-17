import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const ops = vi.hoisted(() => ({ last: vi.fn(), audit: vi.fn(), sweep: vi.fn() }))
vi.mock('@/lib/auth', () => ({ logAudit: ops.audit }))
vi.mock('@/lib/db', () => ({ db: { auditLog: { findFirst: ops.last } } }))
vi.mock('@/lib/reminder-followup', () => ({ runFollowUps: ops.sweep }))
vi.mock('@/lib/sos-realert', () => ({ runSosReAlerts: async () => ({ checked: 0, reAlerted: 0, failed: 0 }) }))
import { followUpAfterTick } from '../followup-scheduler'

const stamp = Date.parse('2026-12-01T11:00:00Z')
beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(stamp)
  ops.sweep.mockResolvedValue({ checked: 0, escalated: 0, failed: 0, skipped: 0 })
  ops.last.mockResolvedValue(null)
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

it('runs once after the primary tick, then observes the cooldown across cold starts', async () => {
  await followUpAfterTick(stamp)
  expect(ops.sweep).toHaveBeenCalledWith({ background: true, offset: 0 })
  expect(ops.audit.mock.calls[0][0]).toMatchObject({ action: 'reminder.escalate.cron', metadata: { actor: 'scheduler' } })
  expect(ops.audit.mock.calls[0][0]).not.toHaveProperty('userId')
  ops.last.mockResolvedValue({ createdAt: new Date(stamp), metadata: '{}' })
  vi.setSystemTime(stamp + 240000)
  await followUpAfterTick(Date.now())
  expect(ops.sweep).toHaveBeenCalledTimes(1)
  vi.setSystemTime(stamp + 300000)
  await followUpAfterTick(Date.now())
  expect(ops.sweep).toHaveBeenCalledTimes(2)
})
it('resumes the next page at the next tick, resetting stale cursors', async () => {
  ops.last.mockResolvedValue({ createdAt: new Date(stamp - 60000), metadata: JSON.stringify({ actor: 'scheduler', nextOffset: 50 }) })
  await followUpAfterTick(stamp)
  expect(ops.sweep).toHaveBeenLastCalledWith({ background: true, offset: 50 })
  vi.setSystemTime(stamp + 700000)
  await followUpAfterTick(Date.now())
  expect(ops.sweep).toHaveBeenLastCalledWith({ background: true, offset: 0 })
})
it('skips invalid continuation requests and protects the primary deadline', async () => {
  for (const metadata of ['bad', '{"nextOffset":5}', '{"actor":"scheduler","nextOffset":-1}']) {
    ops.last.mockResolvedValue({ createdAt: new Date(stamp - 60000), metadata })
    await followUpAfterTick(stamp)
  }
  expect(ops.sweep).not.toHaveBeenCalled()
  ops.last.mockResolvedValue(null)
  await followUpAfterTick(stamp - 16000)
  expect(ops.sweep).not.toHaveBeenCalled()
})
it('isolates failed secondary work without exposing exception text', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  ops.sweep.mockRejectedValue(new Error('private-fixture'))
  await expect(followUpAfterTick(stamp)).resolves.toBeUndefined()
  expect(log).toHaveBeenCalledOnce()
  expect(JSON.stringify(log.mock.calls)).not.toContain('private-fixture')
})
