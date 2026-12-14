import { NextRequest } from 'next/server'
import { db } from '@/lib/db'
import { requireOperatorToken } from '@/lib/operator-token'
import { isEmailEnabled } from '@/lib/integrations'

export const dynamic = 'force-dynamic'

// No physical-schema guessing: Reminder maps to reminders in the model metadata.
// Read only aggregate fields, never subscription tokens or clinical bodies.
async function grouped(model: any, field: string, where = {}, limit?: number) {
  const counts = new Map<string, number>()
  const size = 500
  let cursor: string | undefined
  for (;;) {
    const rows = await model.findMany({
      where, select: { id: true, [field]: true }, orderBy: { id: 'asc' },
      take: size, ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    })
    for (const row of rows) {
      const key = row[field] ?? 'unknown'
      counts.set(key, (counts.get(key) ?? 0) + 1)
    }
    if (rows.length < size) break
    cursor = rows[rows.length - 1].id
  }
  const result = [...counts].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n)
  return limit ? result.slice(0, limit) : result
}

export async function GET(req: NextRequest) {
  const unauthorized = requireOperatorToken(req)
  if (unauthorized) return unauthorized

  const out: Record<string, unknown> = { ok: true, generatedAt: new Date().toISOString() }
  const unavailable: string[] = []
  const read = async (key: string, query: () => Promise<unknown>) => {
    try { out[key] = await query() }
    catch { out[key] = null; unavailable.push(key) }
  }
  const timezoneWhere = { AND: [{ timezone: { not: null } }, { timezone: { not: '' } }] }
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  await read('usersTotal', () => db.user.count())
  await read('usersWithTimezone', () => db.user.count({ where: timezoneWhere }))
  await read('topTimezones', () => grouped(db.user, 'timezone', timezoneWhere, 8))
  await read('pushSubsTotal', () => db.pushSubscription.count())
  await read('pushSubsByType', () => grouped(db.pushSubscription, 'type'))
  await read('pushSubsDistinctUsers', async () => (await grouped(db.pushSubscription, 'userId')).length)
  out.reminderTable = 'reminders'
  await read('remindersTotalRows', () => db.reminder.count())
  await read('reminders24hByStatus', () => grouped(db.reminder, 'status', { date: { gte: since }, deletedAt: null }))
  await read('remindersPendingTotal', () => db.reminder.count({ where: { status: 'pending', deletedAt: null } }))
  await read('remindersAllByStatus', () => grouped(db.reminder, 'status'))
  await read('remindersDateRange', async () => {
    const [first, last] = await Promise.all([
      db.reminder.findFirst({ where: { date: { not: null } }, orderBy: { date: 'asc' }, select: { date: true } }),
      db.reminder.findFirst({ where: { date: { not: null } }, orderBy: { date: 'desc' }, select: { date: true } }),
    ])
    return { mn: first?.date ?? null, mx: last?.date ?? null }
  })
  await read('medicationsTotal', () => db.medication.count())
  await read('medicationsActive', () => db.medication.count({ where: { active: true } }))
  await read('notifs24hByChannel', () => grouped(db.notificationLog, 'channel', { createdAt: { gte: since } }))
  await read('doseReminders24h', () => db.notificationLog.count({ where: { createdAt: { gte: since }, type: 'reminder' } }))
  await read('pushDeliveries24h', () => db.notificationLog.count({ where: { createdAt: { gte: since }, channel: 'push', status: 'sent' } }))
  await read('pushFailures24h', () => db.notificationLog.count({ where: { createdAt: { gte: since }, channel: 'push', status: 'failed' } }))
  await read('pushProcessing24h', () => db.notificationLog.count({ where: { createdAt: { gte: since }, channel: 'push', status: 'processing' } }))
  await read('lastFollowUp', async () => await db.auditLog.findFirst({
    where: { action: 'reminder.escalate.cron' }, orderBy: { createdAt: 'desc' },
    select: { createdAt: true, outcome: true },
  }))
  out.sentryServerConfigured = !!(process.env.SENTRY_DSN?.trim() || process.env.NEXT_PUBLIC_SENTRY_DSN?.trim())
  out.sentryBrowserConfigured = !!process.env.NEXT_PUBLIC_SENTRY_DSN?.trim()
  await read('lastNotificationAt', async () => (await db.notificationLog.findFirst({ orderBy: { createdAt: 'desc' }, select: { createdAt: true } }))?.createdAt ?? null)
  await read('emailConfigured', async () => isEmailEnabled())
  out.ok = unavailable.length === 0
  // Email is the delivery path for password resets, prescription invites and
  // family invites. A missing provider is not a per-query outage, so it is
  // reported separately rather than folded into `unavailable`, but it must be
  // visible: without it those flows tell customers a link was sent and then go
  // quiet, which locks people out of their own records.
  if (!isEmailEnabled()) {
    out.emailWarning =
      'No email provider configured (SENDGRID_API_KEY / SENDGRID_FROM_EMAIL). ' +
      'Password reset, prescription invites and family invites cannot be delivered. ' +
      'The APIs now return an honest 503 instead of a false success.'
    out.ok = false
  }
  if (unavailable.length) out.unavailable = unavailable
  // The status must follow `ok`, not just `unavailable`: a healthy adapter with
  // no email provider is still not a healthy notification system, and an
  // operator polling this endpoint for health would otherwise get 200.
  return Response.json(out, { status: out.ok ? 200 : 503 })
}
