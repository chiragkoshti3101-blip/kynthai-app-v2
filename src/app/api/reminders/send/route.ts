import { recordReminderDelivery } from '@/lib/reminder-delivery'
import { NextRequest, after } from 'next/server'
import { followUpAfterTick } from '@/lib/followup-scheduler'
import { db } from '@/lib/db'
import { requireSystemToken, jsonOk, jsonError } from '@/lib/api-helpers'
import { rateLimit } from '@/lib/security'
import { logger } from '@/lib/logger'
import { sendReminder } from '@/lib/notifications'
import { clockParts, DEFAULT_TZ, isDueNow, resolveLocalInstant, resolvePatientTimezone } from '@/lib/reminder-clock'
import { ensureTodayRemindersForAllActive, SCHEDULE_SELECT } from '@/lib/ensure-reminders'
import { isMedicationDueOnDate, type MedicationScheduleFields } from '@/lib/medication-schedule'
import { catchupDecision, lateMinutes } from '@/lib/reminder-staleness'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const FALLBACK_TZ = DEFAULT_TZ

type ReminderWithOwner = {
  reminderCount: number
  id: string
  date: Date
  time: string
  snoozedUntil: Date | null
  medication: MedicationScheduleFields & {
    id: string
    name: string | null
    dosage: string | null
    active: boolean
    user: {
      id: string
      timezone: string | null
    } | null
    familyMember: {
      userId: string | null
      timezone: string | null
      user: { timezone: string | null } | null
      family: {
        ownerId: string
        owner: { timezone: string | null }
        members: { userId: string | null; role: string }[]
      }
    } | null
  } | null
}

function safeClock(timezone: string | null | undefined, now: Date) {
  try {
    return clockParts(timezone || FALLBACK_TZ, now)
  } catch {
    return clockParts(FALLBACK_TZ, now)
  }
}

function utcDayOffset(now: Date, days: number): Date {
  return new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + days,
  ))
}

function recipientsFor(
  medication: NonNullable<ReminderWithOwner['medication']>,
): string[] {
  const recipients = new Set<string>()
  const family = medication.familyMember?.family
  const patientId = medication.familyMember?.userId

  if (family) {
    recipients.add(family.ownerId)
    if (patientId) recipients.add(patientId)
    for (const member of family.members) {
      if (member.userId && member.role === 'caretaker') recipients.add(member.userId)
    }
  } else if (medication.user?.id) {
    // A direct patient medication is delivered to that patient. Family members
    // are escalation recipients, not copies of every normal dose reminder.
    recipients.add(medication.user.id)
  }

  return [...recipients]
}

// Bound the size of PostgREST IN filters. A relation filter over every active
// medication would expand into one URL containing every active ID.
const PAGE_SIZE = 80

async function* pendingBatches(now: Date): AsyncGenerator<ReminderWithOwner[]> {
  let after: string | undefined
  while (true) {
    const rows: { reminderCount: number; id: string; medicationId: string; date: Date; time: string; snoozedUntil: Date | null }[] =
      await db.reminder.findMany({
        where: {
          ...(after ? { id: { gt: after } } : {}),
          date: { gte: utcDayOffset(now, -1), lte: utcDayOffset(now, 1) },
          status: 'pending',
          deletedAt: null,
        },
        select: { reminderCount: true, id: true, medicationId: true, date: true, time: true, snoozedUntil: true },
        orderBy: { id: 'asc' },
        take: PAGE_SIZE,
      })
    if (!rows.length) break
    const last = rows[rows.length - 1].id
    if (last === after) throw new Error('Reminder page did not advance')
    after = last
    const medicationIds = [...new Set(rows.map(r => r.medicationId))]
    const meds: ({ id: string; userId: string | null; familyMemberId: string | null;
      name: string | null; dosage: string | null; active: boolean } & MedicationScheduleFields)[] =
      await db.medication.findMany({
        where: { id: { in: medicationIds }, active: true, deletedAt: null },
        select: { id: true, userId: true, familyMemberId: true, name: true, dosage: true, active: true, ...SCHEDULE_SELECT },
      })
    const ids = [...new Set(meds.flatMap(m => m.userId ? [m.userId] : []))]
    const memberIds = [...new Set(meds.flatMap(m => m.familyMemberId ? [m.familyMemberId] : []))]
    type Medication = NonNullable<ReminderWithOwner['medication']>
    type Member = NonNullable<Medication['familyMember']> & { id: string }
    const users: NonNullable<Medication['user']>[] = ids.length
      ? await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, timezone: true } })
      : []
    const members: Member[] = memberIds.length ? await db.familyMember.findMany({
      where: { id: { in: memberIds } },
      select: { id: true, userId: true, timezone: true, user: { select: { timezone: true } }, family: {
        select: {
          ownerId: true,
          owner: { select: { timezone: true } },
          members: {
            where: { inviteStatus: 'accepted', userId: { not: null } },
            select: { userId: true, role: true },
          },
        },
      } },
    }) : []
    const byUser = new Map(users.map(u => [u.id, u]))
    const byMember = new Map(members.map(m => [m.id, m]))
    const byMedication = new Map(meds.map(m => [m.id, m]))
    const batch: ReminderWithOwner[] = []
    for (const row of rows) {
      const med = byMedication.get(row.medicationId)
      if (!med) continue
      const user = med.userId ? byUser.get(med.userId) || null : null
      const familyMember = med.familyMemberId ? byMember.get(med.familyMemberId) || null : null
      // Never fall back to a different recipient if a linked family disappeared.
      if (med.familyMemberId && !familyMember?.family?.owner) continue
      batch.push({ ...row, medication: { ...med, user, familyMember } })
    }
    yield batch
    if (rows.length < PAGE_SIZE) break
  }
}

/**
 * Send due medication reminders for every patient's local timezone.
 * Reminder rows carry a calendar date plus HH:MM; the patient's stored IANA
 * timezone (member, then linked user, then owner) decides which row is due. The query spans nearby UTC dates because
 * users can be ahead of or behind the server date.
 */
async function run(req: NextRequest) {
  const limited = rateLimit(req, 60, 60_000)
  if (limited) return limited

  const { response, user } = await requireSystemToken(req)
  if (response || !user) return response!

  const mode = req.nextUrl.searchParams.get('mode') === 'tick' ? 'tick' : 'catchup'
  const now = new Date()

  try {
    const ensured = await ensureTodayRemindersForAllActive()
    let scanned = 0
    let sent = 0
    let skipped = 0
    let skippedStale = 0
    let failed = 0
    const channels: Record<string, number> = {}

    for await (const candidates of pendingBatches(now)) {
      scanned += candidates.length
      for (const reminder of candidates) {
        const medication = reminder.medication
        if (!medication) {
          failed++
          continue
        }

        const family = medication.familyMember?.family
        // H7: dose wall-clock is the patient's, not the caretaker/owner's.
        const patientTimezone = medication.familyMember
          ? resolvePatientTimezone(
              medication.familyMember.timezone,
              medication.familyMember.user?.timezone,
              family?.owner.timezone,
            )
          : medication.user?.timezone || FALLBACK_TZ
        const patientClock = safeClock(patientTimezone, now)
        const rowDate = reminder.date.toISOString().slice(0, 10)

        // M2 snooze: a snoozed dose stays pending and must not fire (or
        // re-fire) until the snooze expires.
        const snoozedUntil = reminder.snoozedUntil
          ? new Date(reminder.snoozedUntil).getTime()
          : null
        if (snoozedUntil !== null && snoozedUntil > now.getTime()) {
          skipped++
          continue
        }
        const snoozeExpired = snoozedUntil !== null &&
          now.getTime() - snoozedUntil <= 12 * 60 * 60 * 1000

        // A reminder belongs to the patient-local calendar date. Never fire a
        // yesterday/tomorrow row merely because the HH:MM matches server time.
        // An expired snooze may cross midnight, so it bypasses the date check.
        if (rowDate !== patientClock.dateStr && !snoozeExpired) {
          skipped++
          continue
        }

        // C5: never fire a row that exists for a non-due date (legacy rows
        // created before structured schedules, PRN, finished courses).
        if (!isMedicationDueOnDate(medication, rowDate)) {
          skipped++
          continue
        }

        // M4 DST: resolveLocalInstant maps a nonexistent spring-forward
        // time to the first valid instant after the gap, so a 02:30 dose
        // fires at 03:00 local instead of never. H11 staleness: catch-up
        // never fires an hours-old dose as if it were due now, and late
        // sends are labelled late (see reminder-staleness.ts). Escalation
        // covers the older window. An expired snooze (M2) always re-alerts.
        const dueInstant = resolveLocalInstant(rowDate, reminder.time, patientTimezone)
        const lateByInstant = Number.isFinite(dueInstant)
          ? Math.floor((now.getTime() - dueInstant) / 60_000)
          : null
        const decision = snoozeExpired
          ? 'send'
          : mode === 'tick'
            ? (isDueNow(reminder.time, patientClock, 8) ||
                (lateByInstant !== null && lateByInstant >= 0 && lateByInstant <= 8)
                ? 'send' : 'not-due')
            : lateByInstant !== null
              ? (lateByInstant < 0 ? 'not-due'
                  : lateByInstant > 120 ? 'skip-stale'
                  : lateByInstant > 15 ? 'send-late' : 'send')
              : catchupDecision(reminder.time, patientClock.timeStr)
        if (decision === 'not-due' || decision === 'skip-stale') {
          if (decision === 'skip-stale') skippedStale++
          skipped++
          continue
        }
        const lateBy = decision === 'send-late'
          ? (lateByInstant !== null && lateByInstant > 0 ? lateByInstant : (lateMinutes(reminder.time, patientClock.timeStr) ?? 0))
          : 0

        const recipients = recipientsFor(medication)
        if (recipients.length === 0) {
          failed++
          continue
        }

        let reminderDelivered = false
        let recipientAttempted = false
        for (const recipientId of recipients) {
          // A snoozed dose must re-alert after the snooze even though the
          // original delivery already used the base dedupe key.
          const dedupeKey = snoozedUntil !== null
            ? `dose:${reminder.id}:${recipientId}:snooze:${snoozedUntil}`
            : `dose:${reminder.id}:${recipientId}`
          recipientAttempted = true
          try {
            const already = await db.notificationLog.findFirst({
              where: {
                userId: recipientId,
                channel: 'push',
                type: 'reminder',
                status: 'sent',
                // `body` is encrypted at rest and cannot support substring
                // matching; dedupeKey is the stable indexed event identifier.
                dedupeKey,
                createdAt: { gte: new Date(now.getTime() - 20 * 60 * 60 * 1000) },
              },
              select: { id: true },
            })
            if (already) {
              skipped++
              continue
            }
          } catch {
            // The central claim below remains the final concurrency guard.
          }

          try {
            const route = await sendReminder(
              recipientId,
              medication.name || 'your medication',
              medication.dosage || '',
              reminder.time,
              {},
              dedupeKey,
              { reminderId: reminder.id, medicationId: medication.id, lateMinutes: lateBy },
            )
            const channel = route.channel || 'none'
            channels[channel] = (channels[channel] || 0) + 1
            if (route.delivered) reminderDelivered = true
            else if (!route.notificationLogId) failed++
          } catch (error) {
            failed++
            logger.phiSafeError(error, 'reminder.multiChannel')
          }
        }

        if (reminderDelivered) {
          sent++
          try {
            if (!await recordReminderDelivery(reminder.id, reminder.reminderCount)) failed++
          } catch (error) {
            failed++
            logger.phiSafeError(error, 'reminder.recordDelivery')
          }
        } else if (!recipientAttempted) {
          failed++
        }
      }
    }

    // One compact, PHI-free line per tick: the operational heartbeat for dose delivery.
    console.log(`[reminders.send] mode=${mode} scanned=${scanned} sent=${sent} skipped=${skipped} failed=${failed} channels=${JSON.stringify(channels)}`)
    if (mode === 'tick' && user.id === 'system') {
      // Keep this outside user-facing requests and manual catch-up runs.
      // The response goes out before any secondary notification work.
      try {
        const startedAt = now.getTime()
        after(() => followUpAfterTick(startedAt))
      } catch {
        console.error('[reminders.escalate] unable to schedule check')
      }
    }
    return jsonOk({
      checked: true,
      mode,
      due: scanned,
      sent,
      skipped,
      skippedStale,
      failed,
      ensured,
      channels,
      timezoneAware: true,
      serverTime: now.toISOString(),
    })
  } catch (error) {
    logger.phiSafeError(error, 'reminder.send')
    return jsonError('Internal server error', 500)
  }
}

export async function GET(req: NextRequest) {
  return run(req)
}

export async function POST(req: NextRequest) {
  return run(req)
}
