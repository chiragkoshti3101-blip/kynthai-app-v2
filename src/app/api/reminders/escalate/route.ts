import { NextRequest } from 'next/server'
import { rateLimit } from '@/lib/security'
import { requireAuthWithCsrf, requireSystemToken, jsonError, jsonOk } from '@/lib/api-helpers'
import { runFollowUps } from '@/lib/reminder-followup'
import { logAudit } from '@/lib/auth'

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
    const result = await runFollowUps(system ? { background: true, offset: Number(offset) } : { userId: user.id })
    if (system || result.escalated || result.failed) {
      await logAudit({
        ...(system ? {} : { userId: user.id }), category: 'system',
        action: system ? 'reminder.escalate.cron' : 'reminder.escalate',
        outcome: result.failed ? 'failure' : 'success',
        metadata: { actor: system ? 'scheduler' : 'account', ...result },
      })
    }
    if (system || result.failed) console.info('[reminders.escalate]', JSON.stringify(result))
    return jsonOk(system ? { ...result, system: true, timezoneAware: true } : result)
  } catch {
    console.error('[reminders.escalate] sweep failed')
    return jsonError('Unable to process pending reminders', 500)
  }
}
