import { db } from '@/lib/db'
import { sendNotification } from '@/lib/notifications'
import { SOS_RE_ALERT_AFTER_MINUTES } from '@/lib/sos'

/**
 * One re-alert for SOS alerts nobody acknowledged (audit H13).
 *
 * Runs from the existing authenticated reminder tick (followup-scheduler),
 * so no new cron is needed. An alert is claimed by stamping reAlertedAt
 * before notifying, so concurrent ticks cannot double-send; the per-
 * recipient dedupe key is a second guard. Acknowledged alerts never
 * re-alert.
 */
export async function runSosReAlerts(now = new Date()): Promise<{
  checked: number
  reAlerted: number
  failed: number
}> {
  const stats = { checked: 0, reAlerted: 0, failed: 0 }
  const cutoff = new Date(now.getTime() - SOS_RE_ALERT_AFTER_MINUTES * 60_000)
  const floor = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const alerts: {
    id: string; familyId: string; reporterId: string | null; memberName: string | null
  }[] = await db.emergencyAlert.findMany({
    where: {
      status: 'active',
      acknowledgedAt: null,
      reAlertedAt: null,
      deletedAt: null,
      createdAt: { gte: floor, lte: cutoff },
    },
    select: { id: true, familyId: true, reporterId: true, memberName: true },
    orderBy: { createdAt: 'asc' },
    take: 50,
  })

  for (const alert of alerts) {
    stats.checked++
    try {
      const claim = await db.emergencyAlert.updateMany({
        where: { id: alert.id, status: 'active', acknowledgedAt: null, reAlertedAt: null },
        data: { reAlertedAt: now },
      })
      if (claim.count !== 1) continue

      const [members, family] = await Promise.all([
        db.familyMember.findMany({
          where: { familyId: alert.familyId, inviteStatus: 'accepted' },
          select: { userId: true },
        }),
        db.family.findFirst({
          where: { id: alert.familyId, deletedAt: null },
          select: { ownerId: true },
        }),
      ])
      const recipientIds = [...new Set([
        ...members.map((m: { userId: string | null }) => m.userId),
        family?.ownerId ?? null,
      ])].filter((id): id is string => Boolean(id) && id !== alert.reporterId)

      let delivered = 0
      for (const recipientId of recipientIds) {
        const result = await sendNotification(
          { userId: recipientId },
          {
            title: `SOS still unacknowledged: ${alert.memberName || 'A family member'} needs help`,
            body: 'An SOS alert from your family has not been acknowledged yet. Please check on them and acknowledge it in Kynthai.',
            type: 'emergency_sos',
            data: { url: '/caretaker', alertId: alert.id },
            dedupeKey: `emergency:${alert.id}:realert:${recipientId}`,
          },
        ).catch(() => null)
        if (result?.delivered || result?.results?.some((r) => r.result?.ok)) delivered++
      }
      if (recipientIds.length && delivered === 0) stats.failed++
      else stats.reAlerted++
    } catch {
      stats.failed++
    }
  }
  return stats
}
