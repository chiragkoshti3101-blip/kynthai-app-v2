import { db } from '@/lib/db'
import { parseTimes } from '@/lib/parse-times'
import { clockParts, DEFAULT_TZ, resolvePatientTimezone } from '@/lib/reminder-clock'
import { isMedicationDueOnDate, type MedicationScheduleFields } from '@/lib/medication-schedule'
import { todayStr } from '@/lib/utils'

/** Schedule columns every reminder-creation query must select (C5). */
export const SCHEDULE_SELECT = {
  scheduleType: true, daysOfWeek: true, intervalDays: true,
  startDate: true, endDate: true, frequency: true, createdAt: true,
} as const

export function localReminderDate(timezone?: string | null): string {
  try {
    return clockParts(timezone || DEFAULT_TZ).isoDate
  } catch {
    return todayStr()
  }
}

/**
 * Create today's pending reminder rows for a medication (idempotent).
 * When the medication's schedule is supplied, non-due dates (weekly off-day,
 * interval off-day, PRN, before start / after end) create nothing.
 */
export async function ensureTodayRemindersForMed(
  medicationId: string,
  timesRaw: unknown,
  dateIso: string = todayStr(),
  schedule?: MedicationScheduleFields | null,
): Promise<number> {
  if (schedule && !isMedicationDueOnDate(schedule, dateIso)) return 0
  const times = parseTimes(timesRaw)
  let created = 0
  for (const time of times) {
    try {
      const exists = await db.reminder.findUnique({
        where: { medicationId_date_time: { medicationId, date: dateIso, time } },
        select: { id: true },
      })
      if (!exists) {
        await db.reminder.create({
          data: { medicationId, date: dateIso, time, status: 'pending' },
        })
        created++
      }
    } catch {
      /* unique race */
    }
  }
  return created
}

/** Ensure every active medication has reminder rows for its owner’s local date. */
export async function ensureTodayRemindersForAllActive(): Promise<number> {
  const now = new Date()
  const size = 80
  let after: string | undefined
  let created = 0
  while (true) {
    const meds: ({ id: string; times: string; userId: string | null; familyMemberId: string | null } &
      MedicationScheduleFields)[] =
      await db.medication.findMany({
        where: { active: true, deletedAt: null, ...(after ? { id: { gt: after } } : {}) },
        select: { id: true, times: true, userId: true, familyMemberId: true, ...SCHEDULE_SELECT },
        orderBy: { id: 'asc' }, take: size,
      })
    if (!meds.length) break
    const last = meds[meds.length - 1].id
    if (last === after) throw new Error('Medication page did not advance')
    after = last
    const ids = [...new Set(meds.flatMap(m => m.userId ? [m.userId] : []))]
    const familyIds = [...new Set(meds.flatMap(m => m.familyMemberId ? [m.familyMemberId] : []))]
    const users: { id: string; timezone: string | null }[] = ids.length
      ? await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, timezone: true } }) : []
    const members: {
      id: string; timezone: string | null
      user: { timezone: string | null } | null
      family: { owner: { timezone: string | null } }
    }[] = familyIds.length
      ? await db.familyMember.findMany({
        where: { id: { in: familyIds } },
        select: {
          id: true, timezone: true,
          user: { select: { timezone: true } },
          family: { select: { owner: { select: { timezone: true } } } },
        },
      }) : []
    const zones = new Map(users.map(u => [u.id, u.timezone]))
    const memberZones = new Map(members.map(m => [m.id, resolvePatientTimezone(
      m.timezone, m.user?.timezone, m.family?.owner?.timezone,
    )]))
    const planned = meds.map(m => {
      // H7: family doses use the patient's zone, not the caretaker's.
      const zone = (m.familyMemberId && memberZones.get(m.familyMemberId)) ||
        (m.userId && zones.get(m.userId)) || DEFAULT_TZ
      let date: string
      try { date = clockParts(zone, now).isoDate } catch { date = clockParts(DEFAULT_TZ, now).isoDate }
      // C5: only due dates get rows — weekly/interval off-days, PRN and
      // out-of-course dates are skipped entirely.
      const due = isMedicationDueOnDate(m, date)
      return { id: m.id, date, times: due ? [...new Set(parseTimes(m.times))] : [] }
    })
    // Include all statuses so a taken or skipped dose is never scheduled again.
    const dates = [...new Set(planned.map(p => p.date))]
    const existing: { medicationId: string; date: Date; time: string }[] = await db.reminder.findMany({
      where: { medicationId: { in: meds.map(m => m.id) }, date: { in: dates } },
      select: { medicationId: true, date: true, time: true },
      orderBy: { id: 'asc' },
    })
    const seen = new Set(existing.map(r => JSON.stringify([r.medicationId, r.date.toISOString(), r.time])))
    const missing = planned.flatMap(p => p.times
      .filter(time => !seen.has(JSON.stringify([p.id, p.date, time])))
      .map(time => ({ medicationId: p.id, date: p.date, time, status: 'pending' })))
    for (let i = 0; i < missing.length; i += 250) {
      const data = missing.slice(i, i + 250)
      try {
        const result = await db.reminder.createMany({ data, skipDuplicates: true })
        created += result.count
      } catch (error) {
        // Some PostgREST deployments only ignore primary-key conflicts.
        // Recheck individual slots only on a concurrent compound-key insert.
        if ((error as { code?: string })?.code !== 'P2002') throw error
        for (const slot of data) {
          try {
            await db.reminder.create({ data: slot })
            created++
          } catch (duplicate) {
            if ((duplicate as { code?: string })?.code !== 'P2002') throw duplicate
          }
        }
      }
    }
    if (meds.length < size) break
  }
  return created
}
