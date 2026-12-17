import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'
import { rateLimit } from '@/lib/security'
import { requireAuth, jsonError, jsonOk } from '@/lib/api-helpers'
import { todayStr, dateStr } from '@/lib/utils'
import { TREATMENT_LINK_APPOINTMENT_STATUSES } from '@/lib/treatment-relationship'
export const dynamic = 'force-dynamic'

// GET /api/doctors/patients/adherence
// Returns all the doctor's patients with their medication adherence stats.
export async function GET(req: NextRequest) {
  const limited = rateLimit(req)
  if (limited) return limited

  const { response, user } = await requireAuth(req)
  if (response || !user) return response!
  const u = user!
  if (u.role !== 'doctor') return jsonError('Only doctors may view patient adherence', 403)

  await logAudit(user.id, 'doctor.patients.adherence', { resourceType: 'Appointment' })

  const profile = await db.doctorProfile.findUnique({ where: { userId: u.id } })
  if (!profile) return jsonError('Doctor profile not found. Submit verification first.', 404)
  if (!profile.verified) return jsonError('Only verified doctors may view patient adherence', 403)

  // Consented links only (C2): adherence/medication counts are clinical
  // data and must not be exposed for unaccepted invitations.
  const appointments = await db.appointment.findMany({
    where: {
      doctorId: profile.id,
      status: { in: [...TREATMENT_LINK_APPOINTMENT_STATUSES] },
      deletedAt: null,
    },
    include: { patient: true },
  })
  const patientIds = Array.from(new Set(appointments.map(((a: any) => a.patientId))))

  const today = todayStr()
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const patients = await Promise.all(
    patientIds.map(async (pid) => {
      const patient = appointments.find((a: any) => a.patientId === pid)!.patient
      const meds = await db.medication.findMany({
        where: { userId: pid, active: true },
      })
      const medIds = meds.map((m: any) => m.id)
      const todayReminders = medIds.length
        ? await db.reminder.findMany({ where: { medicationId: { in: medIds }, date: today } })
        : []
      const weekReminders = medIds.length
        ? await db.reminder.findMany({
            where: { medicationId: { in: medIds }, date: { gte: dateStr(sevenDaysAgo) } },
          })
        : []
      const takenToday = todayReminders.filter((r: any) => r.status === 'taken').length
      const takenWeek = weekReminders.filter((r: any) => r.status === 'taken').length
      const adherence = weekReminders.length
        ? Math.round((takenWeek / weekReminders.length) * 100)
        : 0

      // H4: invite tokens are digest-only at rest, so a link cannot be
      // reconstructed from the database. Report pending state instead;
      // re-issuing a prescription creates a fresh link.
      const latestRx = await db.prescription.findFirst({
        where: { patientId: pid, doctorId: profile.id, inviteStatus: 'sent' },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      })
      const inviteLink = null
      const invitePending = Boolean(latestRx)

      return {
        id: patient.id,
        name: patient.name,
        email: patient.email,
        medications: meds.length,
        todayReminders: todayReminders.length,
        takenToday,
        weekReminders: weekReminders.length,
        takenWeek,
        adherence,
        inviteLink,
        invitePending,
      }
    }),
  )

  return jsonOk({ patients })
}
