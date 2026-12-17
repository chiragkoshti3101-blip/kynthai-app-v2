import { beforeEach, afterEach, expect, it, vi } from 'vitest'
const m = vi.hoisted(() => ({
  user: { findMany: vi.fn(), findUnique: vi.fn() },
  medication: { findMany: vi.fn(), findFirst: vi.fn() },
  reminder: { findMany: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
  notificationLog: { findFirst: vi.fn() },
  familyMember: { findMany: vi.fn() },
  family: { findFirst: vi.fn() },
  send: vi.fn(),
}))
vi.mock('@/lib/db', () => ({ db: m }))
vi.mock('@/lib/notifications', () => ({ sendNotification: m.send }))
import { allowsFollowUp, recordAcceptedFollowUp, runFollowUps } from '../reminder-followup'

const now = new Date('2026-11-18T00:12:00Z')
const since = '2026-11-16T12:30:00Z'
const preferences = { reminders: true, doseFollowUp: true, doseFollowUpSince: since, family: true, shareFollowUp: true, shareFollowUpSince: since }
const user = (id: string, overrides = {}) => ({
  id, isDemo: false, role: 'patient', consentAccepted: true, dataProcessingConsent: true,
  subscriptionTier: 'family_pro',
  deletedAt: null, verificationLevel: 'unverified', timezone: 'UTC', notificationPrefs: JSON.stringify(preferences), ...overrides,
})
const dose = { id: 'row', medicationId: 'med', date: new Date('2026-11-17T00:00:00Z'), time: '23:55', reminderCount: 2 }
const med = { id: 'med', userId: 'one', familyMemberId: null }
const receipt = { delivered: true, results: [{ channel: 'push', result: { ok: true } }] }
const run = () => runFollowUps({ background: true })
const household = () => {
  m.familyMember.findMany.mockImplementation(async ({ where }) => where.role === 'patient'
    ? [{ userId: 'one', familyId: 'house', role: 'patient' }] : [{ userId: 'care' }, { userId: 'off' }, { userId: 'care' }])
  m.family.findFirst.mockResolvedValue({ ownerId: 'ordinary' })
  m.user.findUnique.mockImplementation(async ({ where }) => user(where.id, where.id === 'off' ? { notificationPrefs: null } : {}))
}
beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers()
  vi.setSystemTime(now)
  m.user.findMany.mockResolvedValue([user('one')])
  m.user.findUnique.mockImplementation(async ({ where }) => user(where.id))
  m.medication.findMany.mockResolvedValue([med])
  m.medication.findFirst.mockResolvedValue({ id: 'med' })
  m.reminder.findMany.mockResolvedValue([dose])
  m.reminder.findFirst.mockResolvedValue({ id: 'row' })
  m.reminder.updateMany.mockResolvedValue({ count: 1 })
  m.notificationLog.findFirst.mockResolvedValue(null)
  m.familyMember.findMany.mockResolvedValue([])
  m.send.mockResolvedValue(receipt)
})
afterEach(() => { vi.useRealTimers() })

it('observes the grace period across midnight and never writes dose status', async () => {
  vi.setSystemTime(new Date('2026-11-18T00:09:00Z'))
  expect((await run()).skipped).toBe(1)
  expect(m.send).not.toHaveBeenCalled()
  vi.setSystemTime(new Date('2026-11-18T00:10:00Z'))
  expect((await run()).escalated).toBe(1)
  const update = m.reminder.updateMany.mock.calls[0][0]
  expect(update.where).toMatchObject({ id: 'row', status: 'pending', deletedAt: null, escalated: false, reminderCount: 2 })
  expect(update.data).toEqual({ escalated: true, escalatedAt: expect.any(Date), reminderCount: 3 })
  // H11: escalation catch-up window is 15-240 min, so 61 min late still
  // escalates (dedupe is the escalated-flag CAS); beyond 240 it stops.
  vi.setSystemTime(new Date('2026-11-18T04:00:00Z'))
  expect((await run()).skipped).toBe(1)
  expect(m.send).toHaveBeenCalledTimes(1)
})
it('never sends a background alert without consent or after the choice is withdrawn', async () => {
  for (const fields of [
    { isDemo: true }, { deletedAt: now }, { consentAccepted: false }, { dataProcessingConsent: false },
    { verificationLevel: 'blocked' }, { notificationPrefs: 'invalid' }, { notificationPrefs: null },
    ...[{ reminders: false }, { doseFollowUp: false }, { doseFollowUpSince: now.toISOString() }].map(v => ({
      notificationPrefs: JSON.stringify({ ...preferences, ...v }),
    })),
  ]) {
    m.user.findUnique.mockResolvedValue(user('one', fields))
    expect((await run()).escalated).toBe(0)
  }
  expect(m.send).not.toHaveBeenCalled()
  expect(allowsFollowUp(user('one', { notificationPrefs: JSON.stringify({ ...preferences, family: false }) }), now.getTime(), true)).toBe(false)
})
it('keeps personal follow-ups private until sharing is explicitly selected', async () => {
  household()
  m.user.findUnique.mockResolvedValue(user('one', { notificationPrefs: JSON.stringify({ ...preferences, shareFollowUp: false }) }))
  expect((await run()).escalated).toBe(1)
  expect(m.familyMember.findMany).not.toHaveBeenCalled()
  expect(m.send.mock.calls.map(([target]) => target.userId)).toEqual(['one'])
})
it('selects accepted care roles, removes duplicates and sends no treatment instruction or identifying data', async () => {
  household()
  expect((await run()).escalated).toBe(1)
  expect(m.familyMember.findMany.mock.calls[1][0].where).toMatchObject({ familyId: 'house', role: 'caretaker', inviteStatus: 'accepted' })
  expect(m.send.mock.calls.map(([target]) => target.userId)).toEqual(['one', 'care'])
  for (const [, payload] of m.send.mock.calls) {
    expect(payload.title + ' ' + payload.body).not.toMatch(/take|skip|23:55|medication/i)
    expect(Object.keys(payload.data).sort()).toEqual(['type', 'url'])
    expect(payload.data.type).toBe('pending_review')
  }
  expect(m.send.mock.calls[1][1].data.url).toBe('/caretaker')
})
it('rechecks a removed relationship before sharing', async () => {
  household()
  m.family.findFirst.mockResolvedValueOnce({ ownerId: 'ordinary' }).mockResolvedValue(null)
  expect((await run()).skipped).toBe(1)
  expect(m.send.mock.calls.map(([target]) => target.userId)).toEqual(['one'])
})
it('does not share a managed profile with a removed link or the wrong owner', async () => {
  m.medication.findMany.mockResolvedValue([{ ...med, familyMemberId: 'link' }])
  expect((await run()).skipped).toBe(1)
  m.familyMember.findMany.mockResolvedValue([{ userId: 'two', familyId: 'house', role: 'patient' }])
  m.family.findFirst.mockResolvedValue({ ownerId: 'other' })
  expect((await run()).skipped).toBe(1)
  expect(m.send).not.toHaveBeenCalled()
})
it('does not mark an inbox record or transport failure as an accepted push', async () => {
  m.send.mockResolvedValueOnce({ delivered: false, results: [], notificationLogId: 'inbox' })
    .mockRejectedValueOnce(new Error('offline'))
  expect((await run()).failed).toBe(1)
  expect((await run()).failed).toBe(1)
  expect(m.reminder.updateMany).not.toHaveBeenCalled()
})
it('on retry skips a prior push receipt and waits for every eligible recipient', async () => {
  household()
  m.send.mockResolvedValueOnce(receipt).mockResolvedValueOnce({ delivered: false, results: [] })
  expect((await run()).failed).toBe(1)
  expect(m.reminder.updateMany).not.toHaveBeenCalled()
  m.notificationLog.findFirst.mockImplementation(async ({ where }) => where.userId === 'one' && where.status === 'sent' && where.channel === 'push' ? { id: 'prior' } : null)
  expect((await run()).escalated).toBe(1)
  expect(m.send.mock.calls.map(([target]) => target.userId)).toEqual(['one', 'care', 'care'])
})
it('rechecks a concurrent confirmation or deactivation before dispatch', async () => {
  m.reminder.findFirst.mockResolvedValueOnce(null)
  expect((await run()).skipped).toBe(1)
  m.medication.findFirst.mockResolvedValueOnce(null)
  expect((await run()).skipped).toBe(1)
  expect(m.send).not.toHaveBeenCalled()
})
it('keeps the signed-in owner scope and never treats a stale write as a success', async () => {
  m.reminder.updateMany.mockResolvedValue({ count: 0 })
  expect((await runFollowUps({ userId: 'one' })).escalated).toBe(0)
  expect(m.user.findMany.mock.calls[0][0].where).toEqual({ id: 'one' })
  // C4: owned meds plus legacy family meds with a null owner.
  expect(m.medication.findMany.mock.calls[0][0].where.OR).toEqual([
    { userId: { in: ['one'] } },
    { userId: null, familyMemberId: { not: null } },
  ])
  expect(await recordAcceptedFollowUp({ ...dose, reminderCount: -1 })).toBe(false)
})

it('escalates a legacy family med with userId null via the family owner (C4)', async () => {
  m.medication.findMany.mockResolvedValue([{ id: 'med', userId: null, familyMemberId: 'link' }])
  m.familyMember.findMany.mockImplementation(async ({ where }) => {
    if (where.id?.in) return [{ id: 'link', timezone: null, user: null, family: { ownerId: 'one', deletedAt: null, owner: { timezone: 'UTC' } } }]
    if (where.id === 'link') return [{ userId: null, familyId: 'house', role: 'patient' }]
    return []
  })
  m.family.findFirst.mockResolvedValue({ ownerId: 'one' })
  expect((await run()).escalated).toBe(1)
  expect(m.send.mock.calls.map(([target]) => target.userId)).toEqual(['one'])
})

it('does not escalate a null-owner med whose family owner is not eligible (C4)', async () => {
  m.medication.findMany.mockResolvedValue([{ id: 'med', userId: null, familyMemberId: 'link' }])
  m.familyMember.findMany.mockResolvedValue([
    { id: 'link', family: { ownerId: 'someone-else', deletedAt: null } },
  ])
  // Real DB returns no doses for an empty medicationId `in` list.
  m.reminder.findMany.mockImplementation(async ({ where }) =>
    where.medicationId.in.length ? [dose] : [])
  expect((await run()).checked).toBe(0)
  expect(m.send).not.toHaveBeenCalled()
})

it('never escalates PRN or non-due weekly doses even if a row exists (C5)', async () => {
  // Dose date 2026-11-17 is a Tuesday.
  m.medication.findMany.mockResolvedValue([{ ...med, scheduleType: 'prn', frequency: 'As needed' }])
  expect((await run()).skipped).toBe(1)
  m.medication.findMany.mockResolvedValue([
    { ...med, scheduleType: 'weekly', daysOfWeek: [1], frequency: 'Weekly' },
  ])
  expect((await run()).skipped).toBe(1)
  expect(m.send).not.toHaveBeenCalled()
  // Same med on its due weekday (Monday 2026-11-16) does escalate.
  m.reminder.findMany.mockResolvedValue([{ ...dose, date: new Date('2026-11-16T00:00:00Z') }])
  vi.setSystemTime(new Date('2026-11-17T00:12:00Z'))
  // 23:55 dose on the 16th is 17 minutes old at 00:12 on the 17th.
  expect((await run()).escalated).toBe(1)
})

it('yields after a complete account page and resumes without leaking account identifiers', async () => {
  const page = Array.from({ length: 50 }, (_, i) => user('fixture-' + i))
  m.user.findMany.mockResolvedValueOnce(page).mockResolvedValueOnce([])
  m.medication.findMany.mockImplementation(async () => {
    vi.setSystemTime(new Date(now.getTime() + 31_000))
    return []
  })
  const first = await run()
  expect(first).toEqual({ checked: 0, failed: 0, escalated: 0, skipped: 0, nextOffset: 50 })
  const second = await runFollowUps({ background: true, offset: 50 })
  expect(m.user.findMany.mock.calls[1][0]).toMatchObject({ skip: 50, orderBy: { id: 'asc' } })
  expect(second).not.toHaveProperty('nextOffset')
  expect(m.send).not.toHaveBeenCalled()
})

it('does not escalate when the owner plan excludes missed-dose alerts (H6/H10)', async () => {
  m.user.findMany.mockResolvedValue([user('one', { subscriptionTier: 'plus' })])
  m.user.findUnique.mockImplementation(async ({ where }) => user(where.id, { subscriptionTier: 'plus' }))
  expect((await run()).escalated).toBe(0)
  expect(m.send).not.toHaveBeenCalled()
})

it('escalates a spring-forward nonexistent dose after the gap (M4)', async () => {
  // 2026-03-08 02:30 does not exist in America/New_York; policy fires the
  // dose at 03:00 EDT (07:00Z), so escalation is due 15-60 min after that.
  const early = JSON.stringify({ ...preferences, doseFollowUpSince: '2026-01-01T00:00:00Z', shareFollowUpSince: '2026-01-01T00:00:00Z' })
  m.user.findMany.mockResolvedValue([user('one', { timezone: 'America/New_York', notificationPrefs: early })])
  m.user.findUnique.mockImplementation(async ({ where }) => user(where.id, { timezone: 'America/New_York', notificationPrefs: early }))
  m.reminder.findMany.mockResolvedValue([{ ...dose, date: new Date('2026-03-08T00:00:00Z'), time: '02:30' }])
  vi.setSystemTime(new Date('2026-03-08T07:20:00Z'))
  expect((await run()).escalated).toBe(1)
})

it('waits for snooze expiry before escalating (M2)', async () => {
  m.reminder.findMany.mockResolvedValue([{ ...dose, snoozedUntil: new Date('2026-11-18T00:30:00Z') }])
  expect((await run()).escalated).toBe(0)
  vi.setSystemTime(new Date('2026-11-18T00:50:00Z'))
  expect((await run()).escalated).toBe(1)
})
