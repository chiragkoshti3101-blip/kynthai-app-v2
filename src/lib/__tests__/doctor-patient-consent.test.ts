import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

/**
 * Audit C2 regression tests: a verified doctor adding an existing patient
 * by email must create an invitation (pending_patient_acceptance), not a
 * treatment relationship. Chart and prescribing stay closed until the
 * patient accepts; patient-booked and established appointments keep
 * working.
 */

const mocks = vi.hoisted(() => ({
  appointments: [] as any[],
  users: new Map<string, any>(),
  currentUser: null as any,
  seq: 0,
  atomic: vi.fn(),
  notify: vi.fn(),
  logAudit: vi.fn(),
}))

function matches(where: any, row: any): boolean {
  if (!where) return true
  for (const key of ['id', 'doctorId', 'patientId']) {
    if (where[key] !== undefined && row[key] !== where[key]) return false
  }
  if (where.status !== undefined) {
    const wanted = typeof where.status === 'string' ? [where.status] : where.status.in
    if (!wanted?.includes(row.status)) return false
  }
  if (where.deletedAt === null && row.deletedAt) return false
  return true
}

const withDoctor = (row: any) =>
  row && {
    ...row,
    doctor: {
      id: 'doc-1',
      userId: 'doc-user-1',
      specialization: 'Family Medicine',
      user: { name: 'Doc' },
    },
  }

vi.mock('@/lib/db', () => ({
  db: {
    user: {
      findUnique: async ({ where }: any) =>
        where.id
          ? mocks.users.get(where.id) ?? null
          : [...mocks.users.values()].find((u) => u.email === where.email) ?? null,
      findFirst: async ({ where }: any) =>
        [...mocks.users.values()].find((u) => u.phone === where.phone) ?? null,
      create: async ({ data }: any) => {
        const user = { id: `placeholder-${++mocks.seq}`, ...data }
        mocks.users.set(user.id, user)
        return user
      },
    },
    doctorProfile: {
      findUnique: async () => ({
        id: 'doc-1',
        userId: 'doc-user-1',
        verified: true,
        state: 'CA',
        consultationFee: 10000,
        subscriptionTier: 'pro',
        patientSlotCap: -1,
        user: { timezone: 'America/New_York', name: 'Doc' },
      }),
    },
    doctorAvailabilitySlot: {
      findMany: async () =>
        ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map(
          (day) => ({ day, start: '09:00', end: '17:00' }),
        ),
    },
    appointment: {
      findFirst: async ({ where }: any) =>
        mocks.appointments.find((a) => matches(where, a)) ?? null,
      findMany: async ({ where, include }: any) =>
        mocks.appointments
          .filter((a) => matches(where, a))
          .map((a) => (include?.doctor ? withDoctor(a) : a)),
      findUnique: async ({ where }: any) =>
        withDoctor(mocks.appointments.find((a) => a.id === where.id) ?? null),
      groupBy: async ({ where }: any) => [
        ...new Set(
          mocks.appointments.filter((a) => matches(where, a)).map((a) => a.patientId),
        ),
      ].map((patientId) => ({ patientId })),
      create: async ({ data }: any) => {
        const row = {
          id: `appt-${++mocks.seq}`,
          createdAt: new Date(),
          deletedAt: null,
          ...data,
        }
        mocks.appointments.push(row)
        return row
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0
        for (const row of mocks.appointments) {
          if (matches(where, row)) {
            Object.assign(row, data)
            count++
          }
        }
        return { count }
      },
    },
    prescription: { findFirst: async () => null },
    consultationNote: { findMany: async () => [] },
  },
}))

vi.mock('@/lib/api-helpers', () => ({
  requireAuth: async () => ({ user: mocks.currentUser }),
  requireAuthWithCsrf: async () => ({ user: mocks.currentUser }),
  readJson: (req: NextRequest) => req.json(),
  jsonOk: (body: unknown, status = 200) => Response.json(body, { status }),
  jsonError: (error: string, status = 400, code?: string) =>
    Response.json({ error, ...(code ? { code } : {}) }, { status }),
  parseJsonCol: (value: any, fallback: any) => {
    try {
      return JSON.parse(value)
    } catch {
      return fallback
    }
  },
}))
vi.mock('@/lib/security', () => ({
  rateLimit: () => null,
  rateLimitProduction: async () => null,
  sanitizeText: (v: unknown, max = 1000) =>
    typeof v === 'string' ? v.trim().slice(0, max) : '',
}))
vi.mock('@/lib/auth', () => ({ logAudit: mocks.logAudit }))
vi.mock('@/lib/notifications', () => ({
  sendNotification: mocks.notify,
  sendInvite: vi.fn(),
  sendFollowUp: vi.fn(),
}))
vi.mock('@/lib/supabase-db', () => ({ createRecordsAtomically: mocks.atomic }))
vi.mock('@/lib/logger', () => ({
  logger: { phiSafeError: () => {}, info: () => {}, warn: () => {}, error: () => {} },
}))

import { POST as addPatient } from '@/app/api/doctors/patients/route'
import { GET as listInvitations } from '@/app/api/doctors/patients/invitations/route'
import { PATCH as respondInvitation } from '@/app/api/doctors/patients/invitations/[appointmentId]/route'
import { GET as getChart } from '@/app/api/doctors/patients/[patientId]/chart/route'
import { POST as prescribe } from '@/app/api/doctors/prescribe/route'
import {
  DOCTOR_INVITATION_STATUS,
  isTreatmentLinkStatus,
} from '@/lib/treatment-relationship'

const DOCTOR = { id: 'doc-user-1', role: 'doctor', name: 'Doc', email: 'doc@example.test' }
const PATIENT = { id: 'patient-1', role: 'patient', name: 'Pat', email: 'pat@example.test' }

const req = (path: string, body?: unknown, method = 'POST') =>
  new NextRequest(`https://example.test${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  })

const chart = () =>
  getChart(req('/api/doctors/patients/patient-1/chart', undefined, 'GET'), {
    params: Promise.resolve({ patientId: 'patient-1' }),
  })

const prescribeReq = () =>
  prescribe(
    req('/api/doctors/prescribe', {
      patientId: 'patient-1',
      medications: [{ name: 'Metformin', dosage: '500mg', times: ['09:00'] }],
    }),
  )

function seedAppointment(status: string) {
  const row = {
    id: `seed-${++mocks.seq}`,
    doctorId: 'doc-1',
    patientId: 'patient-1',
    status,
    scheduledAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
    durationMinutes: 30,
    type: 'video',
    reason: 'Initial consultation',
    createdAt: new Date(),
    deletedAt: null,
  }
  mocks.appointments.push(row)
  return row
}

beforeEach(() => {
  mocks.appointments = []
  mocks.users = new Map([
    [
      'patient-1',
      {
        ...PATIENT,
        phone: null,
        state: 'CA',
        allergies: '[]',
        consentAccepted: true,
        dataProcessingConsent: true,
        dateOfBirth: new Date('1990-01-01'),
        chronicConditions: [],
        medications: [],
        prescriptionsReceived: [],
        appointments: [],
        labBookings: [],
        documents: [],
      },
    ],
  ])
  mocks.currentUser = DOCTOR
  mocks.atomic.mockReset()
  mocks.atomic.mockImplementation(async (records: any[]) =>
    records.map((r, i) => ({ id: `rec-${i}`, followUpDate: null, ...r.data })),
  )
  mocks.notify.mockReset()
  mocks.logAudit.mockReset()
})

describe('treatment-link statuses', () => {
  it('excludes invitations and terminal states, keeps consented states', () => {
    expect(isTreatmentLinkStatus(DOCTOR_INVITATION_STATUS)).toBe(false)
    expect(isTreatmentLinkStatus('cancelled')).toBe(false)
    expect(isTreatmentLinkStatus('no_show')).toBe(false)
    for (const status of ['pending', 'confirmed', 'rescheduled', 'completed']) {
      expect(isTreatmentLinkStatus(status)).toBe(true)
    }
  })
})

describe('doctor adds an existing patient by email (C2)', () => {
  it('creates an invitation only: no chart, no prescribing, patient alerted', async () => {
    const res = await addPatient(
      req('/api/doctors/patients', { patientEmail: 'pat@example.test' }),
    )
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.status).toBe('invitation_pending')
    // Identity behind the email is not disclosed back to the doctor.
    expect(body.patient).toEqual({ id: 'patient-1' })

    expect(mocks.appointments).toHaveLength(1)
    expect(mocks.appointments[0].status).toBe(DOCTOR_INVITATION_STATUS)
    expect(mocks.notify).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'patient-1' }),
      expect.objectContaining({ type: 'doctor_invitation' }),
    )
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'doctor.patient.lookup' }),
    )

    expect((await chart()).status).toBe(403)
    expect((await prescribeReq()).status).toBe(403)
    expect(mocks.atomic).not.toHaveBeenCalled()
  })

  it('does not stack a second invitation for the same pair', async () => {
    await addPatient(req('/api/doctors/patients', { patientEmail: 'pat@example.test' }))
    const res = await addPatient(
      req('/api/doctors/patients', { patientEmail: 'pat@example.test' }),
    )
    expect((await res.json()).status).toBe('invitation_pending')
    expect(mocks.appointments).toHaveLength(1)
  })

  it('patient acceptance establishes the link: chart and prescribing open', async () => {
    const add = await addPatient(
      req('/api/doctors/patients', { patientEmail: 'pat@example.test' }),
    )
    const { appointmentId } = await add.json()

    mocks.currentUser = PATIENT
    const list = await listInvitations(
      req('/api/doctors/patients/invitations', undefined, 'GET'),
    )
    expect((await list.json()).invitations).toHaveLength(1)

    const accept = await respondInvitation(
      req(`/api/doctors/patients/invitations/${appointmentId}`, { action: 'accept' }, 'PATCH'),
      { params: Promise.resolve({ appointmentId }) },
    )
    expect(accept.status).toBe(200)
    expect(mocks.appointments[0].status).toBe('pending')

    mocks.currentUser = DOCTOR
    expect((await chart()).status).toBe(200)
    expect((await prescribeReq()).status).toBe(200)
    expect(mocks.atomic).toHaveBeenCalled()
  })

  it('patient decline cancels the invitation and access stays closed', async () => {
    const invitation = seedAppointment(DOCTOR_INVITATION_STATUS)
    mocks.currentUser = PATIENT
    const decline = await respondInvitation(
      req(`/api/doctors/patients/invitations/${invitation.id}`, { action: 'decline' }, 'PATCH'),
      { params: Promise.resolve({ appointmentId: invitation.id }) },
    )
    expect(decline.status).toBe(200)
    expect(mocks.appointments[0].status).toBe('cancelled')

    mocks.currentUser = DOCTOR
    expect((await chart()).status).toBe(403)
    expect((await prescribeReq()).status).toBe(403)
  })

  it('only the invited patient can answer the invitation', async () => {
    const invitation = seedAppointment(DOCTOR_INVITATION_STATUS)
    for (const actor of [DOCTOR, { id: 'patient-2', role: 'patient' }]) {
      mocks.currentUser = actor
      const res = await respondInvitation(
        req(`/api/doctors/patients/invitations/${invitation.id}`, { action: 'accept' }, 'PATCH'),
        { params: Promise.resolve({ appointmentId: invitation.id }) },
      )
      expect(res.status).toBe(403)
    }
    expect(mocks.appointments[0].status).toBe(DOCTOR_INVITATION_STATUS)
  })
})

describe('backward compatibility', () => {
  it('patient-booked pending appointment still grants chart + prescribing', async () => {
    seedAppointment('pending')
    expect((await chart()).status).toBe(200)
    expect((await prescribeReq()).status).toBe(200)
  })

  it.each(['confirmed', 'completed'])(
    'existing %s appointment retains chart access',
    async (status) => {
      seedAppointment(status)
      expect((await chart()).status).toBe(200)
    },
  )

  it('cancelled appointment alone grants nothing', async () => {
    seedAppointment('cancelled')
    expect((await chart()).status).toBe(403)
    expect((await prescribeReq()).status).toBe(403)
  })
})
