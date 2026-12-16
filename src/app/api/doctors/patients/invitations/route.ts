import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'
import { rateLimit } from '@/lib/security'
import { requireAuth, jsonError, jsonOk } from '@/lib/api-helpers'
import { DOCTOR_INVITATION_STATUS } from '@/lib/treatment-relationship'

export const dynamic = 'force-dynamic'

// GET /api/doctors/patients/invitations
// Lists doctor invitations awaiting THIS patient's decision. Until the
// patient accepts, the inviting doctor has no access to their chart,
// documents or prescribing (C2).
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, 30, 60_000)
  if (limited) return limited

  const { response, user } = await requireAuth(req)
  if (response || !user) return response!

  const invitations = await db.appointment.findMany({
    where: {
      patientId: user.id,
      status: DOCTOR_INVITATION_STATUS,
      deletedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    include: {
      doctor: {
        select: {
          id: true,
          specialization: true,
          user: { select: { name: true } },
        },
      },
    },
  })

  await logAudit(user.id, 'doctor.patient.invitations.list', {
    resourceType: 'Appointment',
  })

  return jsonOk({
    invitations: invitations.map((a: any) => ({
      appointmentId: a.id,
      doctor: {
        id: a.doctor.id,
        name: a.doctor.user?.name || 'Doctor',
        specialization: a.doctor.specialization,
      },
      scheduledAt: a.scheduledAt.toISOString(),
      type: a.type,
      reason: a.reason,
      invitedAt: a.createdAt.toISOString(),
    })),
  })
}
