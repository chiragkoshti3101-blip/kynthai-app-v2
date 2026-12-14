import { NextRequest, NextResponse } from 'next/server'
import { requireAuth, requireAuthWithCsrf, jsonError, jsonOk } from '@/lib/api-helpers'
import { db } from '@/lib/db'
import { logger } from '@/lib/logger'
import { logAudit } from '@/lib/auth'
import { z } from 'zod'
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
    let currentPrefs = {
      reminders: true,
      doseFollowUp: false,
      shareFollowUp: false,
      labResults: true,
      emergency: true,
      insights: true,
      family: true,
    }
    if (currentUser?.notificationPrefs) {
      try {
        const parsed = JSON.parse(currentUser.notificationPrefs)
        if (parsed && typeof parsed === 'object') currentPrefs = { ...currentPrefs, ...parsed }
      } catch {
        /* malformed legacy JSON is replaced by safe defaults */
      }
    }

    if (!currentUser) return jsonError('Account unavailable', 404)
    const mergedPrefs = { ...currentPrefs, ...updates } as typeof currentPrefs & {
      doseFollowUpSince?: string
      shareFollowUpSince?: string
    }
    const now = new Date().toISOString()
    if (updates.doseFollowUp === true && (currentPrefs.doseFollowUp !== true || !mergedPrefs.doseFollowUpSince)) {
      mergedPrefs.doseFollowUpSince = now
    }
    if (updates.shareFollowUp === true && (currentPrefs.shareFollowUp !== true || !mergedPrefs.shareFollowUpSince)) {
      mergedPrefs.shareFollowUpSince = now
    }
    // Revocation also clears the dependent consent. Re-enabling the parent
    // does not silently reactivate an earlier sharing decision.
    if (!mergedPrefs.reminders) mergedPrefs.doseFollowUp = false
    if (!mergedPrefs.doseFollowUp) delete mergedPrefs.doseFollowUpSince
    if (!mergedPrefs.doseFollowUp || !mergedPrefs.family) mergedPrefs.shareFollowUp = false
    if (!mergedPrefs.shareFollowUp) delete mergedPrefs.shareFollowUpSince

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
    const defaults = {
      reminders: true,
      doseFollowUp: false,
      shareFollowUp: false,
      labResults: true,
      emergency: true,
      insights: true,
      family: true,
    }
    let prefs = defaults
    if (currentUser?.notificationPrefs) {
      try {
        const parsed = JSON.parse(currentUser.notificationPrefs)
        if (parsed && typeof parsed === 'object') prefs = { ...defaults, ...parsed }
      } catch {
        /* return safe defaults */
      }
    }

    return jsonOk({ preferences: {
      reminders: prefs.reminders, doseFollowUp: prefs.doseFollowUp === true,
      shareFollowUp: prefs.shareFollowUp === true, labResults: prefs.labResults,
      emergency: prefs.emergency, insights: prefs.insights, family: prefs.family,
    } })
  } catch (error) {
    logger.phiSafeError(error, 'notification-prefs.GET')
    return jsonError('Failed to load notification preferences', 500)
  }
}
