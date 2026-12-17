import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'
import { rateLimit } from '@/lib/security'
import { requireAuthWithCsrf, jsonError, jsonOk } from '@/lib/api-helpers'
import { isDoctorInviteSlug } from '@/lib/doctor-invite'
import { DOCTOR_INVITATION_STATUS, isTreatmentLinkStatus } from '@/lib/treatment-relationship'
import { sendNotification } from '@/lib/notifications'

export const dynamic = 'force-dynamic'

/**
 * POST /api/dr/:slug/claim — a signed-in patient claims a doctor's
 * invite link. Creates ONLY a pending_patient_acceptance invitation:
 * no chart access, no prescribing, no tracking until the patient
 * accepts through the existing invitation flow. While sign-in is
 * paused only existing sessions can claim; new patients join the
 * founding waitlist from the landing page instead (no pause bypass).
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const limited = rateLimit(req, 10, 60_000)
  if (limited) return limited
  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!
  const { slug } = await params
  if (!isDoctorInviteSlug(slug)) return jsonError('Invite link not found.', 404)

  const profile = await db.doctorProfile.findUnique({
    where: { inviteSlug: slug } as any,
    include: { user: { select: { name: true } } },
  }).catch(() => null)
  if (!profile || !profile.verified) return jsonError('Invite link not found.', 404)
  if (profile.userId === user.id) return jsonError('You cannot claim your own invite link.', 400)

  const pair = await db.appointment.findMany({
    where: { doctorId: profile.id, patientId: user.id, deletedAt: null },
    select: { id: true, status: true },
  })
  if (pair.some((a: any) => isTreatmentLinkStatus(a.status))) {
    return jsonOk({ status: 'already_linked' })
  }
  const pending = pair.find((a: any) => a.status === DOCTOR_INVITATION_STATUS)
  if (pending) return jsonOk({ status: 'invitation_pending', appointmentId: pending.id })

  const invitation = await db.appointment.create({
    data: {
      doctorId: profile.id,
      patientId: user.id,
      scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      durationMinutes: 30,
      type: 'video',
      status: DOCTOR_INVITATION_STATUS,
      price: profile.consultationFee,
      commission: 0,
      reason: 'Doctor invite link — patient to accept before any clinical access',
    },
  })

  await logAudit({
    userId: user.id,
    action: 'doctor.invite.claim',
    category: 'access',
    resourceType: 'Appointment',
    resourceId: invitation.id,
    httpMethod: 'POST',
    httpPath: req.nextUrl.pathname,
    statusCode: 200,
    outcome: 'success',
    details: 'Patient claimed doctor invite link; awaiting explicit acceptance',
    metadata: { doctorProfileId: profile.id },
  })

  try {
    await sendNotification(
      { userId: user.id, email: user.email },
      {
        title: 'Confirm your doctor connection on Kynthai',
        body: `You opened Dr. ${profile.user?.name || 'your doctor'}'s Kynthai invite. They cannot see your records, prescriptions or adherence unless you accept. Open Kynthai to accept or decline.`,
        type: 'doctor_invitation',
        data: { appointmentId: invitation.id, url: '/patient' },
        dedupeKey: `doctor-invite-claim:${invitation.id}`,
      },
    )
  } catch { /* best-effort */ }

  return jsonOk({ status: 'invitation_pending', appointmentId: invitation.id })
}
