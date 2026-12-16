import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

// Regression tests for C4 (family-path meds stored with userId null, so
// missed-dose escalation never fired) and C5 (structured schedule stored
// at creation on both paths).
const m = vi.hoisted(() => ({
  caller: { id: 'owner-1', subscriptionTier: 'family_pro', timezone: 'America/New_York' },
  medicationCreate: vi.fn(),
  medicationCount: vi.fn(),
  memberFindUnique: vi.fn(),
  memberFindFirst: vi.fn(),
  userFindUnique: vi.fn(),
  ensure: vi.fn(),
}))

vi.mock('@/lib/db', () => ({
  db: {
    medication: { create: m.medicationCreate, count: m.medicationCount },
    familyMember: { findUnique: m.memberFindUnique, findFirst: m.memberFindFirst },
    user: { findUnique: m.userFindUnique },
  },
}))
vi.mock('@/lib/api-helpers', () => ({
  requireAuth: async () => ({ user: m.caller }),
  requireAuthWithCsrf: async () => ({ user: m.caller }),
  jsonOk: (body: unknown, status = 200) => Response.json(body, { status }),
  jsonError: (error: string, status = 400) => Response.json({ error }, { status }),
  readJson: async (req: NextRequest) => req.json().catch(() => null),
  checkConsent: () => null,
  parseJsonCol: (v: string, fallback: unknown) => { try { return JSON.parse(v) } catch { return fallback } },
  audit: vi.fn(),
  validateBody: vi.fn(),
  isResponseError: () => false,
}))
vi.mock('@/lib/security', () => ({
  rateLimit: () => null,
  sanitizeText: (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : ''),
}))
vi.mock('@/lib/auth', () => ({ logAudit: vi.fn() }))
vi.mock('@/lib/ensure-reminders', () => ({
  ensureTodayRemindersForMed: m.ensure,
  // Monday 2026-11-16 in the owner's zone.
  localReminderDate: () => '2026-11-16T00:00:00.000Z',
}))

import { POST as createMedication } from '@/app/api/medications/route'
import { POST as createFamilyMedication } from '@/app/api/family/members/[id]/route'

const post = (url: string, body: unknown) => new NextRequest(url, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})
const createdData = () => m.medicationCreate.mock.calls[0][0].data
const MEMBER_ID = 'c123456789012345678901234' // cuid-shaped; schema rejects other ids

beforeEach(() => {
  vi.resetAllMocks()
  m.caller = { id: 'owner-1', subscriptionTier: 'family_pro', timezone: 'America/New_York' }
  m.medicationCreate.mockImplementation(async ({ data }: any) => ({ id: 'med-1', ...data }))
  m.medicationCount.mockResolvedValue(0)
  m.userFindUnique.mockResolvedValue({ timezone: 'America/New_York' })
  m.memberFindUnique.mockResolvedValue({
    id: MEMBER_ID, familyId: 'family-1', userId: null, role: 'patient',
    family: { id: 'family-1', ownerId: 'owner-1' },
  })
  m.memberFindFirst.mockResolvedValue({ role: 'caretaker' })
  m.ensure.mockResolvedValue(1)
})

describe('POST /api/medications', () => {
  it('stores the caller as owner and derives an interval schedule from frequency', async () => {
    const res = await createMedication(post('https://example.test/api/medications', {
      name: 'Warfarin', dosage: '5 mg', times: ['08:00'], frequency: 'Every other day',
    }))
    expect(res.status).toBe(200)
    expect(createdData()).toMatchObject({
      userId: 'owner-1', familyMemberId: null,
      scheduleType: 'interval', intervalDays: 2,
    })
    expect(createdData().startDate.toISOString()).toBe('2026-11-16T00:00:00.000Z')
    expect(m.ensure).toHaveBeenCalledTimes(1) // due on its anchor day
  })

  it('stores explicit weekly days and creates no reminder for PRN meds', async () => {
    await createMedication(post('https://example.test/api/medications', {
      name: 'Methotrexate', dosage: '15 mg', times: ['08:00'], frequency: 'Weekly',
      scheduleType: 'weekly', daysOfWeek: [1],
    }))
    expect(createdData()).toMatchObject({ scheduleType: 'weekly', daysOfWeek: [1] })

    vi.clearAllMocks()
    m.medicationCreate.mockImplementation(async ({ data }: any) => ({ id: 'med-2', ...data }))
    await createMedication(post('https://example.test/api/medications', {
      name: 'Acetaminophen', dosage: '500 mg', times: ['08:00'], frequency: 'As needed',
    }))
    expect(createdData()).toMatchObject({ scheduleType: 'prn' })
    expect(m.ensure).not.toHaveBeenCalled()
  })

  it('rejects an end date before the start date', async () => {
    const res = await createMedication(post('https://example.test/api/medications', {
      name: 'Amoxicillin', dosage: '500 mg', times: ['08:00'], frequency: 'Daily',
      startDate: '2026-11-20', endDate: '2026-11-16',
    }))
    expect(res.status).toBe(422)
    expect(m.medicationCreate).not.toHaveBeenCalled()
  })
})

describe('POST /api/family/members/[id] (C4)', () => {
  it('stores the family owner as userId even when a caretaker creates the med', async () => {
    m.caller = { id: 'caretaker-1', subscriptionTier: 'family_pro', timezone: 'America/New_York' }
    const res = await createFamilyMedication(
      post(`https://example.test/api/family/members/${MEMBER_ID}`, {
        name: 'Donepezil', dosage: '10 mg', times: ['21:00'], frequency: 'Weekly',
      }),
      { params: Promise.resolve({ id: MEMBER_ID }) },
    )
    expect(res.status).toBe(200)
    expect(createdData()).toMatchObject({
      // Not null (the C4 bug) and not the calling caretaker: the sweep
      // resolves managed profiles against the family owner.
      userId: 'owner-1',
      familyMemberId: MEMBER_ID,
      scheduleType: 'weekly',
      daysOfWeek: [1], // anchored to creation weekday (Monday)
    })
    expect(m.ensure).toHaveBeenCalledTimes(1)
  })

  it('accepts structured schedule fields on the family path', async () => {
    const res = await createFamilyMedication(
      post(`https://example.test/api/family/members/${MEMBER_ID}`, {
        name: 'Alendronate', dosage: '70 mg', times: ['07:00'], frequency: 'Weekly',
        scheduleType: 'weekly', daysOfWeek: [3], endDate: '2027-05-16',
      }),
      { params: Promise.resolve({ id: MEMBER_ID }) },
    )
    expect(res.status).toBe(200)
    expect(createdData()).toMatchObject({ userId: 'owner-1', daysOfWeek: [3] })
    expect(createdData().endDate.toISOString()).toBe('2027-05-16T00:00:00.000Z')
    // Wednesday-only med created on Monday: no reminder row today.
    expect(m.ensure).not.toHaveBeenCalled()
  })
})
