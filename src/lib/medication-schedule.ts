/**
 * Structured medication schedule (audit C5).
 *
 * `Medication.frequency` is free text kept for display/back-compat; the
 * scheduler must never read it directly. The structured fields are:
 *   scheduleType  'daily' | 'weekly' | 'interval' | 'prn'
 *   daysOfWeek    weekly only: 0=Sunday … 6=Saturday (JS getUTCDay convention)
 *   intervalDays  interval only: every N days (2 = every other day)
 *   startDate     first due date (also the interval anchor); null = no bound
 *   endDate       last due date, inclusive; null = open-ended course
 * Legacy rows (created before these columns, or not yet backfilled) have
 * scheduleType null, so resolution falls back to parsing the legacy
 * frequency string; a stored 'daily' is explicit and always wins over the
 * display text. Unknown/'Custom'
 * frequencies resolve to daily — the pre-C5 behaviour — rather than
 * silently stopping reminders for a medicine we cannot interpret.
 *
 * All date maths is on calendar dates (YYYY-MM-DD), never instants, so DST
 * and server timezone cannot shift a due day. Callers pass the owner's
 * local calendar date; `isMedicationDueOnDate` also accepts a Date plus an
 * IANA timezone and converts via reminder-clock.
 */
import { clockParts } from '@/lib/reminder-clock'

export type ScheduleType = 'daily' | 'weekly' | 'interval' | 'prn'

export interface MedicationScheduleFields {
  scheduleType?: string | null
  daysOfWeek?: number[] | null
  intervalDays?: number | null
  startDate?: Date | string | null
  endDate?: Date | string | null
  frequency?: string | null
  createdAt?: Date | string | null
}

export interface ResolvedSchedule {
  scheduleType: ScheduleType
  daysOfWeek: number[]
  intervalDays: number | null
  startDate: string | null // YYYY-MM-DD
  endDate: string | null // YYYY-MM-DD, inclusive
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})/

/** Calendar date (YYYY-MM-DD) for a stored value, or null if unusable. */
export function toDateStr(value: Date | string | null | undefined): string | null {
  if (!value) return null
  const raw = value instanceof Date ? value.toISOString() : String(value)
  const match = DATE_RE.exec(raw)
  if (!match) return null
  const [, y, m, d] = match
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)))
  // Reject overflow dates such as 2026-02-31 instead of rolling them over.
  if (date.getUTCFullYear() !== Number(y) || date.getUTCMonth() !== Number(m) - 1 ||
      date.getUTCDate() !== Number(d)) return null
  return `${y}-${m}-${d}`
}

function dayNumber(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number)
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
}

function dayOfWeek(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

function cleanDays(days: unknown): number[] {
  if (!Array.isArray(days)) return []
  return [...new Set(days.filter((d): d is number =>
    Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6))].sort((a, b) => a - b)
}

function cleanInterval(value: unknown): number | null {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 365
    ? (value as number) : null
}

/**
 * Parse a legacy free-text frequency into a structured schedule.
 * `anchorDate` (YYYY-MM-DD, normally the creation/start date) supplies the
 * weekday for weekly medicines and the phase for interval medicines, since
 * the legacy string carries neither. Choice documented for the backfill
 * migration, which uses createdAt the same way.
 */
export function parseLegacyFrequency(
  frequency: string | null | undefined,
  anchorDate?: string | null,
): ResolvedSchedule {
  const text = (frequency ?? '').trim().toLowerCase()
  const anchor = toDateStr(anchorDate ?? null)
  const base: ResolvedSchedule = {
    scheduleType: 'daily', daysOfWeek: [], intervalDays: null,
    startDate: null, endDate: null,
  }
  if (/\b(as needed|prn|sos|when needed|if needed)\b/.test(text)) {
    return { ...base, scheduleType: 'prn' }
  }
  if (/every other day|alternate days?|every 2 days/.test(text)) {
    return { ...base, scheduleType: 'interval', intervalDays: 2, startDate: anchor }
  }
  const everyN = /every (\d{1,3}) days?/.exec(text)
  if (everyN) {
    const n = cleanInterval(Number(everyN[1]))
    if (n && n > 1) return { ...base, scheduleType: 'interval', intervalDays: n, startDate: anchor }
    return base
  }
  if (/\b(weekly|once a week|every week|once weekly)\b/.test(text)) {
    return {
      ...base, scheduleType: 'weekly',
      daysOfWeek: anchor ? [dayOfWeek(anchor)] : [], startDate: anchor,
    }
  }
  // Daily variants ('Daily', 'Once daily', 'Twice daily', BID, …), 'Custom'
  // and anything unrecognised keep the historical daily behaviour.
  return base
}

/** Effective schedule for a medication row, legacy rows included. */
export function resolveSchedule(med: MedicationScheduleFields): ResolvedSchedule {
  const startDate = toDateStr(med.startDate ?? null)
  const endDate = toDateStr(med.endDate ?? null)
  const anchor = startDate ?? toDateStr(med.createdAt ?? null)
  const type = med.scheduleType
  if (type === 'prn') {
    return { scheduleType: 'prn', daysOfWeek: [], intervalDays: null, startDate, endDate }
  }
  if (type === 'weekly') {
    const days = cleanDays(med.daysOfWeek)
    return {
      scheduleType: 'weekly',
      // A weekly row with no days (partial backfill) keeps the weekday it
      // was created/started on rather than reminding daily or never.
      daysOfWeek: days.length ? days : anchor ? [dayOfWeek(anchor)] : [],
      intervalDays: null, startDate, endDate,
    }
  }
  if (type === 'interval') {
    return {
      scheduleType: 'interval', daysOfWeek: [],
      intervalDays: cleanInterval(med.intervalDays) ?? 2,
      startDate: startDate ?? anchor, endDate,
    }
  }
  if (type === 'daily') {
    return { scheduleType: 'daily', daysOfWeek: [], intervalDays: null, startDate, endDate }
  }
  // No structured schedule (legacy row / column default): derive from the
  // frequency string, preserving any explicit bounds already stored.
  const legacy = parseLegacyFrequency(med.frequency, anchor)
  return {
    ...legacy,
    startDate: startDate ?? legacy.startDate,
    endDate,
  }
}

/**
 * True when a dose should be scheduled/escalated on the given calendar date.
 * `date` is YYYY-MM-DD (preferred), an ISO string, or a Date — for a Date,
 * pass the owner's IANA `timezone` so the local calendar date is used;
 * without one the UTC date part is used (reminder rows store local dates at
 * UTC midnight, so that round-trips).
 */
export function isMedicationDueOnDate(
  med: MedicationScheduleFields,
  date: Date | string,
  timezone?: string | null,
): boolean {
  let dateStr: string | null
  if (date instanceof Date && timezone) {
    try { dateStr = clockParts(timezone, date).dateStr } catch { dateStr = toDateStr(date) }
  } else {
    dateStr = toDateStr(date)
  }
  if (!dateStr) return false
  const schedule = resolveSchedule(med)
  if (schedule.scheduleType === 'prn') return false
  if (schedule.startDate && dateStr < schedule.startDate) return false
  if (schedule.endDate && dateStr > schedule.endDate) return false
  if (schedule.scheduleType === 'weekly') {
    return schedule.daysOfWeek.includes(dayOfWeek(dateStr))
  }
  if (schedule.scheduleType === 'interval') {
    const anchor = schedule.startDate ?? toDateStr(med.createdAt ?? null)
    if (!anchor) return true // no phase known; do not suppress reminders
    const diff = dayNumber(dateStr) - dayNumber(anchor)
    return diff >= 0 && diff % (schedule.intervalDays ?? 2) === 0
  }
  return true
}

export interface ScheduleInput {
  scheduleType?: string | null
  daysOfWeek?: number[] | null
  intervalDays?: number | null
  startDate?: string | null
  endDate?: string | null
  frequency?: string | null
}

/**
 * Normalise create/update input into storable structured fields. Explicit
 * structured fields win; anything omitted is derived from the legacy
 * frequency string anchored at `anchorDateStr` (owner-local today), so old
 * clients that only send `frequency: 'Weekly'` still get a weekly schedule.
 * 'custom' is accepted as an alias: with days it is weekly, with an
 * interval it is interval, otherwise it falls back to frequency parsing.
 */
export function scheduleFieldsForWrite(input: ScheduleInput, anchorDateStr: string) {
  const anchor = toDateStr(anchorDateStr) ?? toDateStr(new Date())
  const startDate = toDateStr(input.startDate ?? null)
  const endDate = toDateStr(input.endDate ?? null)
  const days = cleanDays(input.daysOfWeek)
  const interval = cleanInterval(input.intervalDays)
  let type = input.scheduleType ?? undefined
  if (type === 'custom') type = days.length ? 'weekly' : interval ? 'interval' : undefined
  if (!type || !['daily', 'weekly', 'interval', 'prn'].includes(type)) {
    const legacy = parseLegacyFrequency(input.frequency, startDate ?? anchor)
    return {
      scheduleType: legacy.scheduleType,
      daysOfWeek: legacy.scheduleType === 'weekly' && days.length ? days : legacy.daysOfWeek,
      intervalDays: legacy.scheduleType === 'interval' ? interval ?? legacy.intervalDays : null,
      startDate: startDate ?? legacy.startDate,
      endDate,
    }
  }
  const scheduleType = type as ScheduleType
  return {
    scheduleType,
    daysOfWeek: scheduleType === 'weekly'
      ? (days.length ? days : [dayOfWeek(startDate ?? anchor!)]) : [],
    intervalDays: scheduleType === 'interval' ? interval ?? 2 : null,
    // Interval phase and weekly start anchor to the start date; default it
    // to today so "every other day" created today is due today, not daily.
    startDate: startDate ?? (scheduleType === 'interval' || scheduleType === 'weekly' ? anchor : null),
    endDate,
  }
}

/** Prisma/REST write fragment (dates as Date at UTC midnight, or null). */
export function scheduleDataForWrite(input: ScheduleInput, anchorDateStr: string) {
  const fields = scheduleFieldsForWrite(input, anchorDateStr)
  const asDate = (value: string | null) => value ? new Date(`${value}T00:00:00.000Z`) : null
  return {
    scheduleType: fields.scheduleType,
    daysOfWeek: fields.daysOfWeek,
    intervalDays: fields.intervalDays,
    startDate: asDate(fields.startDate),
    endDate: asDate(fields.endDate),
  }
}
