import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireAuth, requireSystemToken, jsonError, jsonOk, checkConsent } from '@/lib/api-helpers'
import { rateLimit } from '@/lib/security'
import { sendNotification } from '@/lib/notifications'
import { formatNotificationDate } from '@/lib/notification-time'
export const dynamic = 'force-dynamic'

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://kynthai.app'

export async function GET(req: NextRequest) {
  const limited = rateLimit(req)
  if (limited) return limited

  const { response, user } = await requireAuth(req)
  if (response || !user) return response!
  const u = user!

  const consentErr = checkConsent(u)
  if (consentErr) return consentErr

  const now = new Date()
  const windowHours = 72
  const windowEnd = new Date(now.getTime() + windowHours * 60 * 60 * 1000)

  // Quiet hours: 10 PM - 8 AM local time — do not return reminders in that window
  const quietStartHour = 22
  const quietEndHour = 8
  const quietStart = new Date(now)
  quietStart.setHours(quietStartHour, 0, 0, 0)
  const quietEnd = new Date(now)
  quietEnd.setHours(quietEndHour, 0, 0, 0)
  if (quietEnd <= quietStart) {
    quietEnd.setDate(quietEnd.getDate() + 1)
  }

  let appts: any[] = []
  if (u.role === 'patient') {
    appts = await db.appointment.findMany({
      where: {
        patientId: u.id,
        status: { in: ['pending', 'confirmed'] },
        scheduledAt: { gte: now, lte: windowEnd },
        deletedAt: null,
      },
      include: { doctor: { include: { user: true } } },
      orderBy: { scheduledAt: 'asc' },
    })
  } else if (u.role === 'doctor') {
    const profile = await db.doctorProfile.findUnique({ where: { userId: u.id } })
    if (!profile) return jsonOk([])
    appts = await db.appointment.findMany({
      where: {
        doctorId: profile.id,
        status: { in: ['pending', 'confirmed'] },
        scheduledAt: { gte: now, lte: windowEnd },
        deletedAt: null,
      },
      include: { patient: true },
      orderBy: { scheduledAt: 'asc' },
    })
  } else {
    return jsonError('Role not supported', 400)
  }

  const reminders = appts.map((a) => {
    const scheduledAt = a.scheduledAt
    const hide = scheduledAt >= quietStart && scheduledAt <= quietEnd
    return {
      id: a.id,
      scheduledAt: scheduledAt.toISOString(),
      type: a.type,
      status: a.status,
      doctorName: a.doctor?.user?.name ?? null,
      patientName: a.patient?.name ?? null,
      price: a.price,
      reason: a.reason ?? null,
      notes: a.notes ?? null,
      quietHoursHidden: hide,
    }
  })

  return jsonOk(reminders)
}

// POST /api/appointment-reminders — cron job to send email reminders for upcoming appointments
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, 5, 60000)
  if (limited) return limited

  const { response, user } = await requireSystemToken(req)
  if (response || !user) return response!

  const now = new Date()
  const reminderWindow = new Date(now.getTime() + 24 * 60 * 60 * 1000) // next 24 hours
  const soonWindow = new Date(now.getTime() + 20 * 60 * 1000) // next 20 minutes

  try {
    // Two tiers: a 24-hour heads-up for every appointment, and a 15-minute
    // "starting now" nudge for video consultations so neither party misses the
    // call. Each tier has its own dedupe key, so both can fire.
    const upcomingAppts = await db.appointment.findMany({
      where: {
        status: { in: ['pending', 'confirmed'] },
        deletedAt: null,
        OR: [
          { scheduledAt: { gte: now, lte: reminderWindow } },
          { scheduledAt: { gte: now, lte: soonWindow } },
        ],
      },
      include: {
        patient: { select: { id: true, name: true, email: true, timezone: true } },
        doctor: { include: { user: { select: { id: true, name: true, email: true, timezone: true } } } },
      },
    })

    let sent = 0
    for (const appt of upcomingAppts) {
      // Render the appointment in each recipient's stored IANA timezone.
      // The instant is unchanged; only the human-facing wall clock differs.
      const patientDate = formatNotificationDate(appt.scheduledAt, appt.patient.timezone)
      const doctorDate = formatNotificationDate(appt.scheduledAt, appt.doctor.user.timezone)
      const apptType = appt.type === 'video' ? 'Video consultation' : 'In-person visit'
      const minutesUntil = Math.round((appt.scheduledAt.getTime() - now.getTime()) / (1000 * 60))
      const hoursUntil = Math.round((appt.scheduledAt.getTime() - now.getTime()) / (1000 * 60 * 60))

      // Tier 2 (15–20 min out): a "starting now" nudge. This is the one users
      // actually need for a video call — 24 hours of notice does not get anyone
      // to a screen on time.
      const emitSoon = minutesUntil >= 12 && minutesUntil <= 20
      if (emitSoon) {
        const mins = Math.max(minutesUntil, 12)
        const soonTitle = appt.type === 'video' ? 'Your video call starts soon' : 'Your appointment starts soon'
        const callLine = appt.type === 'video'
          ? '\n\nJoin from Kynthai → Appointments → Join call.'
          : ''
        await sendNotification(
          { userId: appt.patientId, email: appt.patient.email },
          {
            title: soonTitle,
            body: `Your ${apptType} with Dr. ${appt.doctor.user.name} starts in about ${mins} minutes (${patientDate}).${callLine}`,
            type: 'appointment_reminder',
            data: { appointmentId: appt.id, minutesUntil: String(minutesUntil), url: '/patient' },
            dedupeKey: `appointment:${appt.id}:soon:${appt.scheduledAt.toISOString()}:patient`,
          }
        ).catch(() => {})
        await sendNotification(
          { userId: appt.doctor.userId, email: appt.doctor.user.email },
          {
            title: appt.type === 'video' ? 'Your video call starts soon' : `${appt.patient.name} arrives soon`,
            body: appt.type === 'video'
              ? `Your video consultation with ${appt.patient.name} starts in about ${mins} minutes (${doctorDate}).\n\nJoin from Kynthai → Appointments → Join call.`
              : `${appt.patient.name}'s visit is in about ${mins} minutes (${doctorDate}).`,
            type: 'appointment_reminder',
            data: { appointmentId: appt.id, patientId: appt.patientId, minutesUntil: String(minutesUntil), url: '/doctor' },
            dedupeKey: `appointment:${appt.id}:soon:${appt.scheduledAt.toISOString()}:doctor`,
          }
        ).catch(() => {})
      }

      // Tier 1 (24-hour heads-up) — skipped when it has already fired, which is
      // what lastReminderSentAt records, so the 24h notice is sent exactly once.
      const alreadyReminded24h = appt.lastReminderSentAt !== null && appt.lastReminderSentAt !== undefined
      if (!alreadyReminded24h && minutesUntil > 720) {
        await sendNotification(
          { userId: appt.patientId, email: appt.patient.email },
          {
            title: `Appointment in ${hoursUntil}h`,
            body: `Your ${apptType} with Dr. ${appt.doctor.user.name} is on ${patientDate}.\n\n` +
              `Reason: ${appt.reason || 'General consultation'}\n\n` +
              `Open Kynthai to prepare: ${APP_URL}/patient`,
            type: 'appointment_reminder',
            data: { appointmentId: appt.id, hoursUntil: String(hoursUntil), url: '/patient' },
            dedupeKey: `appointment:${appt.id}:24h:${appt.scheduledAt.toISOString()}:patient`,
          }
        ).catch(() => {})
        await sendNotification(
          { userId: appt.doctor.userId, email: appt.doctor.user.email },
          {
            title: `Appointment in ${hoursUntil}h`,
            body: `${appt.patient.name}'s ${apptType} is on ${doctorDate}.\n\n` +
              `Reason: ${appt.reason || 'General consultation'}\n\n` +
              `Open Kynthai to prepare: ${APP_URL}/doctor`,
            type: 'appointment_reminder',
            data: { appointmentId: appt.id, patientId: appt.patientId, url: '/doctor' },
            dedupeKey: `appointment:${appt.id}:24h:${appt.scheduledAt.toISOString()}:doctor`,
          }
        ).catch(() => {})
      }

      // Only the 24-hour tier is "the reminder" for dedupe purposes; the
      // 15-minute nudge must not suppress it, nor be suppressed by it.
      if (!alreadyReminded24h && minutesUntil > 720) {
        await db.appointment.update({
          where: { id: appt.id },
          data: { lastReminderSentAt: now },
        }).catch(() => {})
        sent++
      } else if (emitSoon) {
        sent++
      }
    }

    return jsonOk({ appointmentsChecked: upcomingAppts.length, remindersSent: sent })
  } catch (error) {
    return jsonError('Failed to send reminders', 500)
  }
}
