import { describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'
import { recordReminderDelivery } from '@/lib/reminder-delivery'
import { GET } from '@/app/api/reminders/send/route'
import { ensureTodayRemindersForAllActive } from '@/lib/ensure-reminders'

const mocks = vi.hoisted(() => ({
  meds: vi.fn(), users: vi.fn(), members: vi.fn(), rows: vi.fn(), insert: vi.fn(),
  send: vi.fn(), log: vi.fn(), update: vi.fn(), current: vi.fn(),
}))
vi.mock('@/lib/db', () => ({ db: {
  medication: { findMany: mocks.meds }, user: { findMany: mocks.users },
  familyMember: { findMany: mocks.members },
  reminder: { findMany: mocks.rows, createMany: mocks.insert, updateMany: mocks.update, findUnique: mocks.current },
  notificationLog: { findFirst: mocks.log },
} }))
vi.mock('@/lib/security', () => ({ rateLimit: () => null }))
vi.mock('@/lib/api-helpers', () => ({
  requireSystemToken: async () => ({ user: { id: 'fixture' } }),
  jsonOk: (value: unknown) => Response.json(value),
  jsonError: () => new Response(null, { status: 500 }),
}))
vi.mock('@/lib/logger', () => ({ logger: { phiSafeError: vi.fn() } }))
vi.mock('@/lib/notifications', () => ({ sendReminder: mocks.send }))

describe('synthetic schedule batches', () => {
  it('visits 10,001 rows, including a family on the last page, without re-creating existing slots', async () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date('2026-12-13T12:00:00Z'))
      const date = new Date('2026-12-13T00:00:00Z')
      const size = 10001
      const id = (i: number) => String(i).padStart(6, '0')
      const batch = (after: string | undefined, take: number) => {
        const start = after ? Number(after) + 1 : 0
        return Array.from({ length: Math.min(take, size - start) }, (_, i) => id(start + i))
      }
      const last = id(size - 1)
      mocks.meds.mockImplementation(({ where, take }) => {
        const ids: string[] = where.id?.in ?? batch(where.id?.gt, take)
        return ids.map(key => ({
          id: key, userId: key, familyMemberId: key === last ? 'dependent' : null,
          times: '["12:00"]', active: true,
        }))
      })
      mocks.users.mockImplementation(({ where }) => where.id.in.map((key: string) => ({ id: key, timezone: 'UTC' })))
      mocks.members.mockResolvedValue([{ id: 'dependent', userId: 'patient', family: {
        ownerId: 'owner', owner: { timezone: 'UTC' }, members: [
          { role: 'caretaker', userId: 'care' }, { role: 'patient', userId: 'other' },
          { role: 'caretaker', userId: 'owner' },
        ],
      } }])
      mocks.rows.mockImplementation(({ where, take }) => {
        const ids: string[] = where.medicationId?.in ?? batch(where.id?.gt, take)
        return ids.map(key => ({ id: key, reminderCount: 0, medicationId: key, date, time: '12:00' }))
      })
      mocks.log.mockResolvedValue(null)
      mocks.send.mockResolvedValue({ delivered: true, channel: 'push' })
      mocks.update.mockResolvedValue({ count: 1 })
      const res = await GET(new NextRequest('http://localhost/api/reminders/send?mode=tick'))
      expect(res.status).toBe(200)
      expect(await res.json()).toMatchObject({ due: size, sent: size, failed: 0, ensured: 0 })
      expect(mocks.insert).not.toHaveBeenCalled()
      const recipients = mocks.send.mock.calls.map(call => call[0])
      expect(recipients).toHaveLength(size + 2)
      expect(new Set(recipients).size).toBe(size + 2)
      expect(recipients.slice(-3)).toEqual(['owner', 'patient', 'care'])
    } finally {
      vi.useRealTimers()
    }
  }, 30000)

  it('retries a delivery count on conflict without overwriting a newer count', async () => {
    mocks.update.mockResolvedValueOnce({ count: 0 }).mockResolvedValueOnce({ count: 1 })
    mocks.current.mockResolvedValueOnce({ reminderCount: 3 })
    expect(await recordReminderDelivery('sample', 2)).toBe(true)
    expect(mocks.update).toHaveBeenLastCalledWith({
      where: { id: 'sample', reminderCount: 3 }, data: { reminderCount: 4 },
    })
  })

  it('keeps taken doses intact and only inserts distinct missing times', async () => {
    mocks.meds.mockResolvedValue([{ id: 'a', userId: 'one', times: '08:00,14:00,14:00' }])
    mocks.users.mockResolvedValue([{ id: 'one', timezone: 'Asia/Kolkata' }])
    mocks.rows.mockImplementation(({ where }) => [{
      medicationId: 'a', time: '08:00', date: new Date(where.date.in[0]), status: 'taken',
    }])
    mocks.insert.mockResolvedValue({ count: 1 })
    expect(await ensureTodayRemindersForAllActive()).toBe(1)
    expect(mocks.insert).toHaveBeenCalledWith({
      data: [{ medicationId: 'a', time: '14:00', date: expect.any(String), status: 'pending' }],
      skipDuplicates: true,
    })
    mocks.insert.mockRejectedValueOnce(new Error('offline'))
    await expect(ensureTodayRemindersForAllActive()).rejects.toThrow('offline')
  })

  it('creates no rows for weekly off-day, PRN or finished meds (C5)', async () => {
    vi.useFakeTimers()
    try {
      // Monday 2026-11-16, owner in UTC.
      vi.setSystemTime(new Date('2026-11-16T12:00:00Z'))
      mocks.meds.mockResolvedValue([
        { id: 'weekly-wed', userId: 'one', familyMemberId: null, times: '["08:00"]',
          scheduleType: 'weekly', daysOfWeek: [3], frequency: 'Weekly' },
        { id: 'prn', userId: 'one', familyMemberId: null, times: '["08:00"]',
          scheduleType: 'prn', frequency: 'As needed' },
        { id: 'finished', userId: 'one', familyMemberId: null, times: '["08:00"]',
          scheduleType: 'daily', endDate: new Date('2026-11-15T00:00:00Z'), frequency: 'Daily' },
        { id: 'weekly-mon', userId: 'one', familyMemberId: null, times: '["08:00"]',
          scheduleType: 'weekly', daysOfWeek: [1], frequency: 'Weekly' },
      ])
      mocks.users.mockResolvedValue([{ id: 'one', timezone: 'UTC' }])
      mocks.members.mockResolvedValue([])
      mocks.rows.mockResolvedValue([])
      mocks.insert.mockReset().mockResolvedValue({ count: 1 })
      expect(await ensureTodayRemindersForAllActive()).toBe(1)
      expect(mocks.insert).toHaveBeenCalledWith({
        data: [{ medicationId: 'weekly-mon', time: '08:00', date: expect.any(String), status: 'pending' }],
        skipDuplicates: true,
      })
    } finally {
      vi.useRealTimers()
    }
  })
})
