/**
 * Reminder staleness policy (H11).
 *
 * The minute tick fires within its 8-minute window. Catch-up (worker was
 * down, chain died, deploy gap) previously fired ANY pending dose from
 * earlier today with no cap and no late label — an hours-late "dose due
 * now" invites a double dose. Policy:
 *  - <= LATE_LABEL_AFTER_MINUTES late: normal reminder.
 *  - <= MAX_CATCHUP_LATE_MINUTES late: send, explicitly labelled late.
 *  - older: do not send a dose reminder at all. Missed-dose escalation
 *    (separate path, wider window) is the safe signal at that point.
 */
export const LATE_LABEL_AFTER_MINUTES = 15
export const MAX_CATCHUP_LATE_MINUTES = 120

/** Escalation fires 15 min after due, and catch-up keeps trying this long. */
export const ESCALATION_MIN_MINUTES = 15
export const ESCALATION_MAX_MINUTES = 240

function toMinutes(hhmm: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

/** Minutes the dose is late at owner-local `nowHhmm`; null if unparseable. */
export function lateMinutes(dueHhmm: string, nowHhmm: string): number | null {
  const due = toMinutes(dueHhmm)
  const now = toMinutes(nowHhmm)
  if (due === null || now === null) return null
  return now - due
}

export type CatchupDecision = 'send' | 'send-late' | 'skip-stale' | 'not-due'

export function catchupDecision(dueHhmm: string, nowHhmm: string): CatchupDecision {
  const late = lateMinutes(dueHhmm, nowHhmm)
  if (late === null || late < 0) return 'not-due'
  if (late > MAX_CATCHUP_LATE_MINUTES) return 'skip-stale'
  if (late > LATE_LABEL_AFTER_MINUTES) return 'send-late'
  return 'send'
}

export function inEscalationWindow(minutesLate: number): boolean {
  return minutesLate >= ESCALATION_MIN_MINUTES && minutesLate <= ESCALATION_MAX_MINUTES
}
