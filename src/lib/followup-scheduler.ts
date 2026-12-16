import { db } from '@/lib/db'
import { logAudit } from '@/lib/auth'
import { runFollowUps } from '@/lib/reminder-followup'
import { runSosReAlerts } from '@/lib/sos-realert'

const ACTION = 'reminder.escalate.cron'
const INTERVAL = 270_000 // five one-minute ticks with 30 seconds of jitter
const RESUME_LIFETIME = 600_000

/** For verified system callers only. A session cannot set a scheduling cursor.
 * The audit table stores only aggregate counts and a numeric offset. */
export async function runScheduledFollowUps(offset = 0) {
  const result = await runFollowUps({ background: true, offset })
  // H13: re-alert unacknowledged SOS alerts once, on the same tick.
  const sos = await runSosReAlerts().catch(() => ({ checked: 0, reAlerted: 0, failed: 1 }))
  const combined = { ...result, sosChecked: sos.checked, sosReAlerted: sos.reAlerted, sosFailed: sos.failed }
  await logAudit({
    category: 'system', action: ACTION, outcome: result.failed ? 'failure' : 'success',
    metadata: { actor: 'scheduler', ...combined },
  })
  console.info('[reminders.escalate]', JSON.stringify(combined))
  return combined
}

/** The existing minute worker is already authenticated. Do not compete with
 * its primary delivery deadline. A later tick can retry an unfinished batch. */
export async function followUpAfterTick(startedAt: number) {
  try {
    if (Date.now() - startedAt >= 15_000) return
    const last = await db.auditLog.findFirst({
      where: { action: ACTION, userId: null, category: 'system' },
      orderBy: { createdAt: 'desc' }, select: { createdAt: true, metadata: true },
    })
    let offset = 0
    if (last) {
      const age = Date.now() - new Date(last.createdAt).getTime()
      if (age >= 0 && age < RESUME_LIFETIME) {
        try {
          const data = JSON.parse(last.metadata || '{}')
          if (data.actor === 'scheduler' && Number.isSafeInteger(data.nextOffset) &&
              data.nextOffset > 0 && data.nextOffset < 100_000_000) offset = data.nextOffset
        } catch {
          // Ignore invalid legacy metadata. Never pass it to the database.
        }
        if (offset === 0 && age < INTERVAL) return
      }
    }
    if (Date.now() - startedAt >= 15_000) return
    await runScheduledFollowUps(offset)
  } catch {
    // Never expose error values from the database or block primary reminders.
    console.error('[reminders.escalate] scheduled check failed')
  }
}
