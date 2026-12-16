import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'
import { sanitizeText, rateLimit } from '@/lib/security'
import { requireAuthWithCsrf, jsonError, jsonOk, readJson } from '@/lib/api-helpers'
import { sendNotification } from '@/lib/notifications'
import {
  DOCTOR_INVITATION_STATUS,
  TREATMENT_LINK_APPOINTMENT_STATUSES,
  isTreatmentLinkStatus,
} from '@/lib/treatment-relationship'
import {
  DEFAULT_APPOINTMENT_MINUTES,
  MAX_APPOINTMENT_MINUTES,
  clinicTimeZone,
  findNextBookableSlot,
  isSlotConflictError,
} from '@/lib/doctor-availability'
export const dynamic = 'force-dynamic'

// POST /api/doctors/patients
// Invites a patient to the doctor's panel. Free tier caps at 5 patients;
// returns 402 if exceeded.
//
// C2: adding an existing patient by ID/email/phone must NOT create a
// treatment relationship. The appointment is created as
// `pending_patient_acceptance`, which grants no chart, document,
// prescription-history or prescribing access. The patient is notified and
// must explicitly accept (PATCH
// /api/doctors/patients/invitations/:appointmentId) before the appointment
// becomes an ordinary `pending` booking. The response deliberately omits
// the matched patient's name/email so this endpoint cannot be used to
// confirm identities behind an email/phone number.
export async function POST(req: NextRequest) {
  // Patient lookup by email/phone is an enumeration surface: throttle it
  // well below the generic API limit and audit every attempt below.
  const limited = rateLimit(req, 10, 60_000)
  if (limited) return limited

  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user!
  if (u.role !== 'doctor') return jsonError('Only doctors may add patients', 403)

  const profile = await db.doctorProfile.findUnique({
    where: { userId: u.id },
    include: { user: { select: { timezone: true, name: true } } },
  })
  if (!profile) return jsonError('Doctor profile not found. Submit verification first.', 404)
  if (!profile.verified) return jsonError('Only verified doctors may add patients', 403)

  const body = await readJson<{
    patientEmail?: string
    patientPhone?: string
    patientId?: string
    name?: string
    age?: number
    reason?: string
  }>(req)
  if (!body) return jsonError('Invalid JSON', 400)

  const lookupMethod = body.patientId
    ? 'id'
    : body.patientEmail
      ? 'email'
      : body.patientPhone
        ? 'phone'
        : 'none'

  // Find or create patient — try id, then email, then phone
  let patient = body.patientId ? await db.user.findUnique({ where: { id: body.patientId } }) : null
  if (!patient && body.patientEmail) {
    patient = await db.user.findUnique({ where: { email: sanitizeText(body.patientEmail, 254).toLowerCase() } })
  }
  if (!patient && body.patientPhone) {
    const phone = sanitizeText(body.patientPhone, 20)
    if (/^\+[1-9]\d{7,14}$/.test(phone)) {
      patient = await db.user.findFirst({ where: { phone } })
    }
  }
  const foundExisting = Boolean(patient)
  let createdPlaceholder = false
  if (!patient) {
    // Create a placeholder patient account (no password — must accept invite).
    const email = sanitizeText(body.patientEmail, 254).toLowerCase()
    const phone = body.patientPhone ? sanitizeText(body.patientPhone, 20) : ''
    if (!email && !phone) return jsonError('patientEmail, patientPhone, or patientId is required', 400)
    patient = await db.user.create({
      data: {
        email: email || `placeholder-${Date.now()}@kynthai.app`,
        phone: phone && /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null,
        name: sanitizeText(body.name, 120) || 'Patient',
        role: 'patient',
        password: null,
      },
    })
    createdPlaceholder = true
  }

  // Audit the lookup itself (never the searched email/phone) so probing for
  // patient accounts is visible even when no invitation is created.
  await logAudit({
    userId: u.id,
    action: 'doctor.patient.lookup',
    category: 'access',
    resourceType: 'User',
    resourceId: patient.id,
    httpMethod: 'POST',
    httpPath: req.nextUrl.pathname,
    statusCode: 200,
    outcome: 'success',
    details: 'Doctor patient lookup for panel invitation',
    metadata: { lookupMethod, foundExisting, createdPlaceholder },
  })

  if (patient.id === u.id) return jsonError('You cannot add yourself as a patient', 400)

  // Existing relationship state for this doctor–patient pair.
  const pairAppointments = await db.appointment.findMany({
    where: { doctorId: profile.id, patientId: patient.id, deletedAt: null },
    select: { id: true, status: true },
  })
  if (pairAppointments.some((a: any) => isTreatmentLinkStatus(a.status))) {
    return jsonOk({ added: false, status: 'already_linked', patient: { id: patient.id } })
  }
  const pendingInvitation = pairAppointments.find(
    (a: any) => a.status === DOCTOR_INVITATION_STATUS,
  )
  if (pendingInvitation) {
    // Do not stack duplicate invitations (or re-notify) for the same pair.
    return jsonOk({
      added: false,
      status: 'invitation_pending',
      appointmentId: pendingInvitation.id,
      patient: { id: patient.id },
    })
  }

  // Cap counts distinct patients the doctor treats or has invited.
  const panelPatients = await db.appointment.groupBy({
    by: ['patientId'],
    where: {
      doctorId: profile.id,
      deletedAt: null,
      status: { in: [...TREATMENT_LINK_APPOINTMENT_STATUSES, DOCTOR_INVITATION_STATUS] },
    },
  })
  const { canAddPatient } = await import('@/lib/doctor-subscription')
  const capCheck = canAddPatient(panelPatients.length, profile.subscriptionTier, profile.patientSlotCap)
  if (!capCheck.allowed) {
    return jsonError(
      `Free-tier patient cap (${capCheck.cap}) reached. Upgrade to Pro to add more patients.`,
      402,
    )
  }

  // Propose a real bookable instant under the same clinic-zone hours and
  // overlap rules as POST /api/appointments, so the patient sees a concrete
  // appointment to accept. The invitation does not hold the slot (the
  // overlap exclusion constraint covers pending/confirmed/rescheduled
  // only); acceptance re-checks and can 409 if the slot was taken.
  const from = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const [windows, live] = await Promise.all([
    db.doctorAvailabilitySlot.findMany({
      where: { doctorId: profile.id, active: true },
      select: { day: true, start: true, end: true },
    }),
    db.appointment.findMany({
      where: {
        doctorId: profile.id,
        status: { in: ['pending', 'confirmed', 'rescheduled'] },
        deletedAt: null,
        scheduledAt: {
          gte: new Date(from.getTime() - MAX_APPOINTMENT_MINUTES * 60_000),
          lt: new Date(from.getTime() + 15 * 24 * 60 * 60 * 1000),
        },
      },
      select: { scheduledAt: true, durationMinutes: true },
    }),
  ])
  const scheduledAt = findNextBookableSlot({
    windows,
    clinicTimeZone: clinicTimeZone(profile.user?.timezone),
    from,
    appointmentMinutes: DEFAULT_APPOINTMENT_MINUTES,
    booked: live.map((a: any) => ({ at: a.scheduledAt, durationMinutes: a.durationMinutes })),
  })
  if (!scheduledAt) {
    return jsonError(
      'No open slot in your availability over the next 14 days. Set your clinic hours and try again.',
      409,
      'NO_AVAILABILITY',
    )
  }

  let invitation
  try {
    invitation = await db.appointment.create({
      data: {
        doctorId: profile.id,
        patientId: patient.id,
        scheduledAt,
        durationMinutes: DEFAULT_APPOINTMENT_MINUTES,
        type: 'video',
        // Invitation only — no clinical access until patient acceptance.
        status: DOCTOR_INVITATION_STATUS,
        price: profile.consultationFee,
        commission: 0,
        reason: sanitizeText(body.reason, 500) || 'Initial consultation',
      },
    })
  } catch (error) {
    if (isSlotConflictError(error)) {
      return jsonError('That slot was just taken. Try adding the patient again.', 409, 'SLOT_UNAVAILABLE')
    }
    throw error
  }

  await logAudit({
    userId: u.id,
    action: 'doctor.patient.invite',
    category: 'access',
    resourceType: 'Appointment',
    resourceId: invitation.id,
    httpMethod: 'POST',
    httpPath: req.nextUrl.pathname,
    statusCode: 200,
    outcome: 'success',
    details: 'Doctor invited patient; awaiting patient acceptance before any clinical access',
    metadata: { patientId: patient.id, foundExisting, createdPlaceholder },
  })

  // Alert the patient: they must know a doctor is asking to connect, and
  // that nothing is shared unless they accept. Best-effort — the invitation
  // is also listed by GET /api/doctors/patients/invitations.
  try {
    const doctorName = profile.user?.name || u.name || 'A doctor'
    await sendNotification(
      { userId: patient.id, email: patient.email },
      {
        title: 'A doctor invited you to connect on Kynthai',
        body: `Dr. ${doctorName} invited you to become their patient on Kynthai. They cannot see your health records or prescribe for you unless you accept. Open Kynthai to accept or decline.`,
        type: 'doctor_invitation',
        data: { appointmentId: invitation.id, url: '/patient' },
        dedupeKey: `doctor-invitation:${invitation.id}`,
      },
    )
  } catch {
    /* best-effort */
  }

  return jsonOk({
    added: true,
    status: 'invitation_pending',
    appointmentId: invitation.id,
    patient: { id: patient.id },
  })
}
