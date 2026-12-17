import { describe, expect, it } from 'vitest'
import {
  canAccessFeature,
  canAddMedicationCount,
  canAddMemberProfile,
  entitlementsFor,
  normalizeTier,
} from '../entitlements'
import { evaluateEscalationStatus } from '../escalation-status'
import { mergeNotificationPrefs, ESCALATION_CONSENT_UPDATE } from '../notification-prefs'
import {
  isNonexistentLocalTime,
  resolveLocalInstant,
  resolvePatientTimezone,
} from '../reminder-clock'
import { isIllegibleDosage, scanReviewIssues } from '../scan-review'
import { resolveSosLocation, summarizeSosDelivery } from '../sos'
import { localDayStart, FREE_TIER_AI_LIMIT, FREE_TIER_MEDICINE_LIMIT } from '../free-tier-guard'

describe('entitlements mirror published plans (H10/M3)', () => {
  it('free: 1 profile, 10 meds, 3 AI/day, escalation to 1 caregiver, no scan/pill', () => {
    const free = entitlementsFor('free')
    expect(free.maxMemberProfiles).toBe(1)
    expect(free.maxMedications).toBe(10)
    expect(free.aiChatsPerDay).toBe(3)
    expect(FREE_TIER_MEDICINE_LIMIT).toBe(10)
    expect(FREE_TIER_AI_LIMIT).toBe(3)
    for (const feature of [
      'prescription_scan', 'pill_identifier', 'caregiver_dashboard',
      'family_analytics', 'weekly_adherence_summary',
    ] as const) {
      expect(canAccessFeature('free', feature).allowed).toBe(false)
    }
    expect(canAccessFeature('free', 'missed_dose_escalation').allowed).toBe(true)
    expect(free.maxAlertCaregivers).toBe(1)
    expect(free.monthlyCaps.aiSearch).toBe(10)
  })

  it('plus: 1 profile, unlimited meds, capped AI, scan + pill ID, escalation to 1', () => {
    const plus = entitlementsFor('plus')
    expect(plus.maxMemberProfiles).toBe(1)
    expect(plus.maxMedications).toBeNull()
    expect(plus.aiChatsPerDay).toBeNull()
    expect(canAccessFeature('plus', 'prescription_scan').allowed).toBe(true)
    expect(canAccessFeature('plus', 'pill_identifier').allowed).toBe(true)
    expect(canAccessFeature('plus', 'missed_dose_escalation').allowed).toBe(true)
    expect(plus.maxAlertCaregivers).toBe(1)
    expect(plus.monthlyCaps).toMatchObject({ aiChat: 300, vision: 30, aiSearch: 30, smsSegments: 30 })
  })

  it('family pro: 4 profiles and every family feature', () => {
    expect(entitlementsFor('family_pro').maxMemberProfiles).toBe(4)
    expect(entitlementsFor('family_pro').maxAlertCaregivers).toBeNull()
    expect(entitlementsFor('family_pro').monthlyCaps).toMatchObject({ aiChat: 600, vision: 60, aiSearch: 60, smsSegments: 100 })
    for (const feature of [
      'prescription_scan', 'pill_identifier', 'caregiver_dashboard',
      'family_analytics', 'missed_dose_escalation', 'sos',
    ] as const) {
      expect(canAccessFeature('family_pro', feature).allowed).toBe(true)
    }
  })

  it('SOS is never paywalled; unknown tiers fail closed to free; pro = plus', () => {
    expect(canAccessFeature('free', 'sos').allowed).toBe(true)
    expect(normalizeTier('unexpected')).toBe('free')
    expect(normalizeTier(undefined)).toBe('free')
    expect(normalizeTier('pro')).toBe('plus')
  })

  it('caps: paid family is not blocked at 3 meds; free stops at 10', () => {
    expect(canAddMedicationCount('family_pro', 25)).toBe(true)
    expect(canAddMedicationCount('plus', 25)).toBe(true)
    expect(canAddMedicationCount('free', 9)).toBe(true)
    expect(canAddMedicationCount('free', 10)).toBe(false)
    expect(canAddMemberProfile('free', 1)).toBe(false)
    expect(canAddMemberProfile('family_pro', 3)).toBe(true)
    expect(canAddMemberProfile('family_pro', 4)).toBe(false)
  })
})

describe('escalation armed state (H6)', () => {
  const allOn = { reminders: true, doseFollowUp: true, family: true, shareFollowUp: true }

  it('armed only with plan + consent + recipients', () => {
    expect(evaluateEscalationStatus({
      tier: 'family_pro', prefs: allOn, hasFamily: true, recipientCount: 2,
    }).armed).toBe(true)
  })

  it('explains plan and consent blockers instead of implying protection', () => {
    const status = evaluateEscalationStatus({
      tier: 'free',
      prefs: { reminders: true, doseFollowUp: false, family: true, shareFollowUp: false },
      hasFamily: true,
      recipientCount: 1,
    })
    expect(status.armed).toBe(false)
    // Alerts are on every plan now — only consent blockers remain.
    expect(status.planEntitled).toBe(true)
    expect(status.blockers.map((b) => b.code)).toEqual([
      'followup_consent_missing', 'sharing_consent_missing',
    ])
  })

  it('consent capture stamps since-times and revocation clears dependents', () => {
    const now = new Date('2026-12-16T12:00:00Z')
    const merged = mergeNotificationPrefs(null, ESCALATION_CONSENT_UPDATE, now)
    expect(merged.doseFollowUpSince).toBe(now.toISOString())
    expect(merged.shareFollowUpSince).toBe(now.toISOString())
    const revoked = mergeNotificationPrefs(JSON.stringify(merged), { reminders: false }, now)
    expect(revoked.doseFollowUp).toBe(false)
    expect(revoked.shareFollowUp).toBe(false)
    expect(revoked.doseFollowUpSince).toBeUndefined()
  })
})

describe('patient timezone + DST policy (H7/M4)', () => {
  it('member zone wins over linked user and owner; invalid values skipped', () => {
    expect(resolvePatientTimezone('America/Los_Angeles', 'America/Chicago', 'America/New_York'))
      .toBe('America/Los_Angeles')
    expect(resolvePatientTimezone(null, 'America/Chicago', 'America/New_York'))
      .toBe('America/Chicago')
    expect(resolvePatientTimezone('Bogus/Zone', null, 'America/New_York'))
      .toBe('America/New_York')
    expect(resolvePatientTimezone(null, null, null)).toBe('America/New_York')
  })

  it('spring-forward nonexistent 02:30 fires at 03:00 local', () => {
    expect(isNonexistentLocalTime('2026-03-08', '02:30', 'America/New_York')).toBe(true)
    expect(new Date(resolveLocalInstant('2026-03-08', '02:30', 'America/New_York')).toISOString())
      .toBe('2026-03-08T07:00:00.000Z')
  })

  it('fall-back ambiguous 01:30 fires at the first occurrence', () => {
    expect(isNonexistentLocalTime('2026-11-01', '01:30', 'America/New_York')).toBe(false)
    expect(new Date(resolveLocalInstant('2026-11-01', '01:30', 'America/New_York')).toISOString())
      .toBe('2026-11-01T05:30:00.000Z')
  })

  it('ordinary times resolve in the patient zone, not the caretaker zone', () => {
    // 08:00 in Los Angeles = 16:00Z in winter; New York would be 13:00Z.
    expect(new Date(resolveLocalInstant('2026-01-15', '08:00', 'America/Los_Angeles')).toISOString())
      .toBe('2026-01-15T16:00:00.000Z')
  })
})

describe('scan review safety (H14)', () => {
  it('blocks illegible dosage and empty times', () => {
    expect(isIllegibleDosage('Not legible or not provided')).toBe(true)
    expect(isIllegibleDosage('500 mg')).toBe(false)
    const issues = scanReviewIssues({
      name: 'Metformin',
      dosage: 'Not legible or not provided',
      times: [],
      frequency: 'Not specified',
      instructions: null,
    })
    expect(issues.map((i) => i.field)).toEqual(['dosage', 'times', 'frequency'])
  })

  it('a fully reviewed draft has no issues', () => {
    expect(scanReviewIssues({
      name: 'Metformin', dosage: '500 mg', times: ['08:00'],
      frequency: 'Once daily', instructions: 'With food',
    })).toEqual([])
  })
})

describe('SOS honesty (H13)', () => {
  it('placeholder locations are not shared; real geolocation is', () => {
    expect(resolveSosLocation({ location: 'Patient app' }).shared).toBe(false)
    expect(resolveSosLocation({ location: 'Caretaker app — Mom' }).shared).toBe(false)
    const geo = resolveSosLocation({ latitude: 40.1, longitude: -73.9, accuracyMeters: 25 })
    expect(geo.shared).toBe(true)
    expect(geo.text).toContain('40.1,-73.9')
    expect(resolveSosLocation({ latitude: 999, longitude: 0 }).shared).toBe(false)
  })

  it('summary never claims delivery that did not happen', () => {
    expect(summarizeSosDelivery([], false).message).toContain('no family members')
    expect(summarizeSosDelivery(
      [{ name: 'A', pushDelivered: false, smsDelivered: false, delivered: false }], false,
    ).message).toContain('could not be confirmed')
    expect(summarizeSosDelivery(
      [{ name: 'A', pushDelivered: true, smsDelivered: false, delivered: true }], true,
    ).message).toContain('delivered to all 1')
  })
})

describe('free-tier local day (M3)', () => {
  it('AI quota day starts at local midnight, not UTC midnight', () => {
    // 2026-01-15T02:00Z is still Jan 14 evening in New York.
    const start = localDayStart('America/New_York', new Date('2026-01-15T02:00:00Z'))
    expect(start.toISOString()).toBe('2026-01-14T05:00:00.000Z')
  })
})
