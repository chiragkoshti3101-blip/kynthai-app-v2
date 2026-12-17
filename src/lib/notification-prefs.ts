/**
 * Shared notification-preference merging, including escalation consent
 * timestamps (audit H6). Used by PATCH /api/user/notification-prefs and by
 * family invite acceptance, so consent captured in either place behaves
 * identically: enabling follow-ups/sharing stamps a "since" time (no
 * backlog alerts from before consent), and revoking a parent switch
 * clears the dependent consent instead of silently reactivating it later.
 */

export interface NotificationPrefs {
  reminders: boolean
  doseFollowUp: boolean
  shareFollowUp: boolean
  labResults: boolean
  emergency: boolean
  insights: boolean
  family: boolean
  doseFollowUpSince?: string
  shareFollowUpSince?: string
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  reminders: true,
  doseFollowUp: false,
  shareFollowUp: false,
  labResults: true,
  emergency: true,
  insights: true,
  family: true,
}

export function parseNotificationPrefs(raw: string | null | undefined): NotificationPrefs {
  if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS }
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return { ...DEFAULT_NOTIFICATION_PREFS, ...parsed }
    }
  } catch {
    /* malformed legacy JSON is replaced by safe defaults */
  }
  return { ...DEFAULT_NOTIFICATION_PREFS }
}

export type NotificationPrefsUpdate = Partial<
  Pick<NotificationPrefs, 'reminders' | 'doseFollowUp' | 'shareFollowUp' | 'labResults' | 'emergency' | 'insights' | 'family'>
>

export function mergeNotificationPrefs(
  currentRaw: string | null | undefined,
  updates: NotificationPrefsUpdate,
  now = new Date(),
): NotificationPrefs {
  const current = parseNotificationPrefs(currentRaw)
  const merged: NotificationPrefs = { ...current, ...updates }
  const nowIso = now.toISOString()
  if (updates.doseFollowUp === true && (current.doseFollowUp !== true || !merged.doseFollowUpSince)) {
    merged.doseFollowUpSince = nowIso
  }
  if (updates.shareFollowUp === true && (current.shareFollowUp !== true || !merged.shareFollowUpSince)) {
    merged.shareFollowUpSince = nowIso
  }
  if (!merged.reminders) merged.doseFollowUp = false
  if (!merged.doseFollowUp) delete merged.doseFollowUpSince
  if (!merged.doseFollowUp || !merged.family) merged.shareFollowUp = false
  if (!merged.shareFollowUp) delete merged.shareFollowUpSince
  return merged
}

/** The one explicit consent action that arms missed-dose follow-ups. */
export const ESCALATION_CONSENT_UPDATE: NotificationPrefsUpdate = {
  reminders: true,
  doseFollowUp: true,
  family: true,
  shareFollowUp: true,
}
