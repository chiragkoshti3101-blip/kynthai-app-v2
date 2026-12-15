/**
 * Time helpers for medication reminder cron + in-app inbox.
 *
 * Reminder rows store a local-looking "HH:MM" plus a date. New accounts sync their
 * IANA timezone so cron matching follows the user's local wall clock. Legacy rows
 * use the scheduler fallback timezone unless a caller passes another zone.
 * Never use UTC clock parts for dose times when a local timezone is available.
 */

export const DEFAULT_TZ = 'America/New_York'

export interface ClockParts {
  dateStr: string
  timeStr: string
  prevDateStr: string
  prevTimeStr: string
  isoDate: string
}

// Reuse expensive ICU formatters across reminders without retaining unbounded input.
const formatters = new Map<string, Intl.DateTimeFormat>()
const MAX_FORMATTERS = 64

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const cached = formatters.get(timeZone)
  if (cached) return cached
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  if (formatters.size >= MAX_FORMATTERS) {
    const oldest = formatters.keys().next()
    if (!oldest.done) formatters.delete(oldest.value)
  }
  formatters.set(timeZone, fmt)
  return fmt
}

function partsInZone(now: Date, timeZone: string) {
  const fmt = formatterFor(timeZone)
  const bag = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]))
  const dateStr = `${bag.year}-${bag.month}-${bag.day}`
  const hour = String(bag.hour ?? '00').padStart(2, '0')
  const minute = String(bag.minute ?? '00').padStart(2, '0')
  return { dateStr, timeStr: `${hour}:${minute}` }
}

export function clockParts(timeZone = DEFAULT_TZ, now = new Date()): ClockParts {
  const cur = partsInZone(now, timeZone)
  const prev = partsInZone(new Date(now.getTime() - 60_000), timeZone)
  return {
    dateStr: cur.dateStr,
    timeStr: cur.timeStr,
    prevDateStr: prev.dateStr,
    prevTimeStr: prev.timeStr,
    isoDate: `${cur.dateStr}T00:00:00.000Z`,
  }
}

/** HH:MM strings for now and the previous N minutes (covers cron lag). */
export function nearbyTimeStrings(timeZone = DEFAULT_TZ, now = new Date(), minutesBack = 5): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (let i = 0; i <= minutesBack; i++) {
    const t = partsInZone(new Date(now.getTime() - i * 60_000), timeZone).timeStr
    if (!seen.has(t)) {
      seen.add(t)
      out.push(t)
    }
  }
  return out
}

/** True when a stored "HH:MM" is due now or within the last few minutes. */
export function isDueNow(time: string, clock: ClockParts, minutesBack = 5): boolean {
  if (time === clock.timeStr || time === clock.prevTimeStr) return true
  // Extra lag window for GitHub Actions / Hobby cron drift
  const [h = 0, m = 0] = time.split(':').map(Number)
  const [ch = 0, cm = 0] = clock.timeStr.split(':').map(Number)
  const doseMins = h * 60 + m
  const nowMins = ch * 60 + cm
  let delta = nowMins - doseMins
  if (delta < -12 * 60) delta += 24 * 60 // crossed midnight
  return delta >= 0 && delta <= minutesBack
}

/**
 * True when the value is a real IANA zone the Intl API accepts. Login bodies
 * carry whatever the client's `Intl.DateTimeFormat().resolvedOptions()`
 * returned, so this guards against a bad or hostile string before it is
 * persisted: an invalid zone would make every later clockParts() call throw
 * and silently fall back to DEFAULT_TZ.
 */
export function isValidIanaTimezone(value: unknown): value is string {
  if (typeof value !== 'string' || !value || value.length > 64) return false
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: value })
    return true
  } catch {
    return false
  }
}
