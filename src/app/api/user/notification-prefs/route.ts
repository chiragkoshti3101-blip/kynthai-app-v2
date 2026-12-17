import { NextRequest } from 'next/server'
import { requireAuth, requireAuthWithCsrf, jsonError, jsonOk } from '@/lib/api-helpers'
import { db } from '@/lib/db'
import { logger } from '@/lib/logger'
import { logAudit } from '@/lib/auth'
import { z } from 'zod'
import { mergeNotificationPrefs, parseNotificationPrefs } from '@/lib/notification-prefs'
import { evaluateEscalationStatus, parseEscalationPrefs } from '@/lib/escalation-status'
import { hasEntitlement } from '@/lib/entitlements'
export const dynamic = 'force-dynamic'

// PATCH /api/user/notification-prefs
// Update per-channel notification preference toggles.
// Requires authenticated CSRF-verified session. All fields are optional
// (partial update).
const notificationPrefsSchema = z.object({
  reminders:   z.boolean().optional(),
  doseFollowUp: z.boolean().optional(),
  shareFollowUp: z.boolean().optional(),
  labResults:  z.boolean().optional(),
  emergency:   z.boolean().optional(),
  insights:    z.boolean().optional(),
  family:      z.boolean().optional(),
})

export async function PATCH(req: NextRequest) {
  const { response, user } = await requireAuthWithCsrf(req)
  if (response || !user) return response!

  const raw = await req.text().catch(() => null)
  if (!raw) return jsonError('Request body is required', 400)

  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    return jsonError('Invalid JSON', 400)
  }

  const result = notificationPrefsSchema.safeParse(parsed)
  if (!result.success) {
    const fields: Record<string, string> = {}
    for (const issue of result.error.issues) {
      fields[issue.path.join('.')] = issue.message
    }
    return jsonError('Validation failed', 422, 'VALIDATION_ERROR', { fields })
  }

  const updates = result.data
  const updateKeys = Object.keys(updates)
  if (updateKeys.length === 0) {
    return jsonError('Provide at least one preference to update', 400)
  }

  try {
    // requireAuth intentionally returns a minimal user projection, so read the
    // persisted preference JSON directly before merging this partial update.
    const currentUser = await db.user.findUnique({
      where: { id: user.id },
      select: { notificationPrefs: true },
    })
    if (!currentUser) return jsonError('Account unavailable', 404)
    const mergedPrefs = mergeNotificationPrefs(currentUser.notificationPrefs, updates)

    const saved = await db.user.updateMany({
      where: { id: user.id, notificationPrefs: currentUser.notificationPrefs ?? null },
      data: { notificationPrefs: JSON.stringify(mergedPrefs) },
    })
    if (saved.count !== 1) return jsonError('Preferences changed. Refresh and try again.', 409)

    await logAudit(user.id, 'notification_prefs.update', updateKeys.join(', '))

    return jsonOk({
      preferences: {
        reminders:  mergedPrefs.reminders,
        doseFollowUp: mergedPrefs.doseFollowUp === true,
        shareFollowUp: mergedPrefs.shareFollowUp === true,
        labResults: mergedPrefs.labResults,
        emergency:  mergedPrefs.emergency,
        insights:   mergedPrefs.insights,
        family:     mergedPrefs.family,
      },
    })
  } catch (error) {
    logger.phiSafeError(error, 'notification-prefs.PATCH')
    return jsonError('Failed to update notification preferences', 500)
  }
}

// GET /api/user/notification-prefs
// Returns current notification preferences (with sensible defaults if not yet set).
export async function GET(req: NextRequest) {
  const { response, user } = await requireAuth(req)
  if (response || !user) return response!

  try {
    const currentUser = await db.user.findUnique({
      where: { id: user.id },
      select: { notificationPrefs: true },
    })
    const prefs = parseNotificationPrefs(currentUser?.notificationPrefs)
    const escalation = await escalationStatusFor(user.id, user.subscriptionTier, prefs)

    return jsonOk({ preferences: {
      reminders: prefs.reminders, doseFollowUp: prefs.doseFollowUp === true,
      shareFollowUp: prefs.shareFollowUp === true, labResults: prefs.labResults,
      emergency: prefs.emergency, insights: prefs.insights, family: prefs.family,
    }, escalation })
  } catch (error) {
    logger.phiSafeError(error, 'notification-prefs.GET')
    return jsonError('Failed to load notification preferences', 500)
  }
}

/**
 * H6: whether missed-dose alerts would actually fire for this account,
 * with plain-language blockers for the dashboard "alerts not armed" state.
 */
async function escalationStatusFor(
  userId: string,
  tier: string | null | undefined,
  prefs: ReturnType<typeof parseNotificationPrefs>,
) {
  const [owned, memberships] = await Promise.all([
    db.family.findMany({ where: { ownerId: userId }, select: { id: true, ownerId: true } }),
    db.familyMember.findMany({
      where: { userId, inviteStatus: 'accepted' },
      select: { familyId: true },
    }),
  ])
  const familyIds = [...new Set([
    ...owned.map((f: { id: string }) => f.id),
    ...memberships.map((m: { familyId: string }) => m.familyId),
  ])]
  // Escalation is governed by the family owner's plan, which may not be
  // this account's plan (e.g. a patient in a Family Pro household).
  let effectiveTier = tier
  if (familyIds.length && !hasEntitlement(tier, 'missed_dose_escalation')) {
    const families = await db.family.findMany({
      where: { id: { in: familyIds } },
      select: { owner: { select: { subscriptionTier: true } } },
    })
    if (families.some((f: { owner: { subscriptionTier: string | null } | null }) =>
      hasEntitlement(f.owner?.subscriptionTier, 'missed_dose_escalation'))) {
      effectiveTier = 'family_pro'
    }
  }
  let recipientCount = 0
  if (familyIds.length) {
    const recipients = await db.familyMember.findMany({
      where: { familyId: { in: familyIds }, inviteStatus: 'accepted' },
      select: { userId: true },
    })
    const otherIds = [...new Set(
      recipients.map((r: { userId: string | null }) => r.userId)
        .filter((id: string | null) => id && id !== userId),
    )] as string[]
    if (otherIds.length) {
      // A recipient only receives shared follow-ups after their own
      // consent switches are on; count only those who can actually be
      // alerted so "armed" never overstates protection.
      const accounts = await db.user.findMany({
        where: { id: { in: otherIds } },
        select: { id: true, notificationPrefs: true },
      })
      recipientCount = accounts.filter(
        (a: { notificationPrefs: string | null }) => {
          const rp = parseEscalationPrefs(a.notificationPrefs)
          return rp.reminders === true && rp.doseFollowUp === true &&
            rp.family === true && rp.shareFollowUp === true
        },
      ).length
    }
  }
  return evaluateEscalationStatus({
    tier: effectiveTier,
    prefs,
    hasFamily: familyIds.length > 0,
    recipientCount,
  })
}
