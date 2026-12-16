import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'
import { rateLimit, sanitizeText } from '@/lib/security'
import { requireAuthWithCsrf, jsonError, jsonOk, readJson } from '@/lib/api-helpers'
import { sendNotification } from '@/lib/notifications'
import { DOCTOR_INVITATION_STATUS } from '@/lib/treatment-relationship'
import { isSlotConflictError } from '@/lib/doctor-availability'

export const dynamic = 'force-dynamic'

// PATCH /api/doctors/patients/invitations/:appointmentId
// Body: { action: 'accept' | 'decline' }
//
// The patient's explicit decision on a doctor's panel invitation (C2).
// Only the invited patient may call this. Accepting moves the appointment
// to ordinary `pending` (doctor confirmation/payment then follow the
// existing booking flow, and the treatment relationship begins). Declining
// cancels it; the doctor never gains clinical access. Patients can also
// revoke an established link later by cancelling the appointment through
// the existing appointment flow.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ appointmentId: string }> },
) {
  const limited = rateLimit(req, 30, 60_000)
  if (limited) return limited

  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const u = user!

  const { appointmentId } = await params
  if (!appointmentId || appointmentId.length > 120) {
    return jsonError('Invalid appointment id', 400)
  }

  const body = await readJson<{ action?: string }>(req)
  const action = sanitizeText(body?.action, 20)
  if (action !== 'accept' && action !== 'decline') {
    return jsonError("action must be 'accept' or 'decline'", 400)
  }

  const invitation = await db.appointment.findUnique({
    where: { id: appointmentId },
    include: { doctor: { select: { userId: true } } },
  })
  if (!invitation || invitation.deletedAt) {
    return jsonError('Invitation not found', 404)
  }
  if (invitation.patientId !== u.id) {
    await logAudit({
      userId: u.id,
      action: 'doctor.patient.invitation.respond',
      category: 'access',
      resourceType: 'Appointment',
      resourceId: appointmentId,
      httpMethod: 'PATCH',
      httpPath: req.nextUrl.pathname,
      statusCode: 403,
      outcome: 'forbidden',
      details: 'Invitation response denied: not the invited patient',
    })
    return jsonError('Forbidden', 403)
  }
  if (invitation.status !== DOCTOR_INVITATION_STATUS) {
    return jsonError('This invitation has already been answered', 409, 'INVITATION_ANSWERED')
  }

  const nextStatus = action === 'accept' ? 'pending' : 'cancelled'
  let updated
  try {
    // Compare-and-swap on the invitation status so a double-submit or a
    // racing decline cannot resurrect an answered invitation. Accepting
    // enters the slot-overlap exclusion constraint: if another booking
    // took the proposed slot meanwhile, this 409s and the invitation
    // stays pending for the patient to decline or the doctor to re-propose.
    updated = await db.appointment.updateMany({
      where: {
        id: appointmentId,
        patientId: u.id,
        status: DOCTOR_INVITATION_STATUS,
        deletedAt: null,
      },
      data: { status: nextStatus },
    })
  } catch (error) {
    if (isSlotConflictError(error)) {
      return jsonError(
        'That appointment time was just taken. Ask the doctor to propose a new time.',
        409,
        'SLOT_UNAVAILABLE',
      )
    }
    throw error
  }
  if (!updated?.count) {
    return jsonError('This invitation has already been answered', 409, 'INVITATION_ANSWERED')
  }

  await logAudit({
    userId: u.id,
    action: action === 'accept'
      ? 'doctor.patient.invitation.accept'
      : 'doctor.patient.invitation.decline',
    category: 'access',
    resourceType: 'Appointment',
    resourceId: appointmentId,
    httpMethod: 'PATCH',
    httpPath: req.nextUrl.pathname,
    statusCode: 200,
    outcome: 'success',
    details: action === 'accept'
      ? 'Patient accepted doctor invitation; treatment relationship established'
      : 'Patient declined doctor invitation; no clinical access granted',
  })

  try {
    await sendNotification(
      { userId: invitation.doctor.userId },
      {
        title: action === 'accept' ? 'Patient accepted your invitation' : 'Patient declined your invitation',
        body: action === 'accept'
          ? 'The patient accepted and is now in your panel. Confirm the appointment to begin care.'
          : 'The patient declined your panel invitation.',
        type: 'doctor_invitation_response',
        data: { appointmentId, status: nextStatus, url: '/doctor' },
        dedupeKey: `doctor-invitation:${appointmentId}:${action}`,
      },
    )
  } catch {
    /* best-effort */
  }

  return jsonOk({ appointmentId, status: nextStatus })
}
