/**
 * "Alerts armed" evaluation for missed-dose escalation (audit H6).
 *
 * Escalation needs all of: a plan that includes missed-dose alerts
 * (Family Pro), reminders on, background follow-ups consented, and — for
 * sharing with caregivers — family updates + sharing consented on both
 * sides. Consent can be captured on any plan; this helper explains, in
 * plain language, exactly why alerts are not armed so the dashboard never
 * silently implies protection that is not active.
 */

import { canAccessFeature } from './entitlements'

export interface EscalationPrefs {
  reminders?: boolean
  doseFollowUp?: boolean
  family?: boolean
  shareFollowUp?: boolean
}

export type EscalationBlockerCode =
  | 'plan_required'
  | 'reminders_off'
  | 'followup_consent_missing'
  | 'sharing_consent_missing'
  | 'no_recipients'

export interface EscalationStatus {
  /** True only when a missed dose would actually alert someone. */
  armed: boolean
  planEntitled: boolean
  /** The account holder's own consent switches are all on. */
  consentComplete: boolean
  blockers: { code: EscalationBlockerCode; message: string }[]
}

export function evaluateEscalationStatus(input: {
  tier: string | null | undefined
  prefs: EscalationPrefs | null | undefined
  /** Whether this account shares doses with / receives from a family. */
  hasFamily: boolean
  /**
   * Accepted linked family recipients (excluding self), when known.
   * Omit when unknown; the no-recipients blocker is then not raised.
   */
  recipientCount?: number
}): EscalationStatus {
  const prefs = input.prefs ?? {}
  const planEntitled = canAccessFeature(input.tier, 'missed_dose_escalation').allowed
  const blockers: EscalationStatus['blockers'] = []

  if (!planEntitled) {
    blockers.push({
      code: 'plan_required',
      message: 'Missed-dose alerts are included on every plan (Free/Plus: 1 caregiver, Family Pro: unlimited).',
    })
  }
  if (prefs.reminders !== true) {
    blockers.push({
      code: 'reminders_off',
      message: 'Medication reminders are off, so missed doses cannot be detected.',
    })
  }
  if (prefs.doseFollowUp !== true) {
    blockers.push({
      code: 'followup_consent_missing',
      message: 'Background follow-ups are not turned on yet.',
    })
  }
  if (input.hasFamily && (prefs.family !== true || prefs.shareFollowUp !== true)) {
    blockers.push({
      code: 'sharing_consent_missing',
      message: 'Sharing follow-ups with caregivers is not turned on. Each caregiver must also turn it on in their own settings.',
    })
  }
  if (input.hasFamily && input.recipientCount !== undefined && input.recipientCount <= 0) {
    blockers.push({
      code: 'no_recipients',
      message: 'No accepted family member has turned on alert sharing yet, so no caregiver can receive alerts.',
    })
  }

  const consentComplete =
    prefs.reminders === true &&
    prefs.doseFollowUp === true &&
    (!input.hasFamily || (prefs.family === true && prefs.shareFollowUp === true))

  return {
    armed: blockers.length === 0,
    planEntitled,
    consentComplete,
    blockers,
  }
}

/** Parse the stored notificationPrefs JSON defensively. */
export function parseEscalationPrefs(raw: string | null | undefined): EscalationPrefs {
  if (!raw) return {}
  try {
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    return {
      reminders: parsed.reminders === true,
      doseFollowUp: parsed.doseFollowUp === true,
      family: parsed.family === true,
      shareFollowUp: parsed.shareFollowUp === true,
    }
  } catch {
    return {}
  }
}
