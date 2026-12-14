import { NextRequest } from 'next/server'
import { rateLimit } from '@/lib/security'
import { requireAuthWithCsrf, requireSystemToken, jsonError, jsonOk } from '@/lib/api-helpers'
import { runFollowUps } from '@/lib/reminder-followup'
import { logAudit } from '@/lib/auth'
import { runScheduledFollowUps } from '@/lib/followup-scheduler'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** A session may only process schedules owned by that account. System sweeps
 * use the same opt-in gate regardless of which server endpoint is called. */
export async function POST(req: NextRequest) {
  const system = (req.headers.get('authorization') || '').startsWith('Bearer ')
  if (!system) {
    const limited = rateLimit(req, 30, 60_000)
    if (limited) return limited
  }
  const { response, user } = system ? await requireSystemToken(req) : await requireAuthWithCsrf(req)
  if (response || !user) return response || jsonError('Unauthorized', 401)
  if (system && user.id !== 'system') return jsonError('Forbidden', 403)
  try {
    const offset = system ? req.headers.get('x-follow-up-offset') ?? '0' : '0'
    if (!/^(0|[1-9]\d{0,7})$/.test(offset)) return jsonError('Invalid offset', 400)
    if (system) {
      const result = await runScheduledFollowUps(Number(offset))
      return jsonOk({ ...result, system: true, timezoneAware: true })
    }
    const result = await runFollowUps({ userId: user.id })
    if (result.escalated || result.failed) {
      await logAudit({
        userId: user.id, category: 'system', action: 'reminder.escalate',
        outcome: result.failed ? 'failure' : 'success',
        metadata: { actor: 'account', ...result },
      })
    }
    if (result.failed) console.info('[reminders.escalate]', JSON.stringify(result))
    return jsonOk(result)
  } catch {
    console.error('[reminders.escalate] sweep failed')
    return jsonError('Unable to process pending reminders', 500)
  }
}
